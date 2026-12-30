/**
 * ISC Service — Korea Autos
 * Consulta documentos (facturas, cotizaciones) del sistema ISC via SSH + sqlcmd.
 * Conexion: SSH a Windows Server → sqlcmd con Windows Auth → parse output.
 */

const { Client } = require('ssh2');
const fs = require('fs');
const path = require('path');

const ISC_HOST = process.env.ISC_SSH_HOST || '18.218.151.254';
const ISC_USER = process.env.ISC_SSH_USER || 'Administrator';
const ISC_KEY_PATH = process.env.ISC_SSH_KEY_PATH || path.join(require('os').homedir(), '.ssh', 'id_ed25519');
const ISC_EMP_NIT = '9382932-9';
const SQL_INSTANCE = 'localhost\\SERVER';
const SQL_DB = 'VENTAS';

function execSqlCmd(query) {
    return new Promise((resolve, reject) => {
        const conn = new Client();
        const escaped = query.replace(/"/g, '\\"');
        const cmd = `sqlcmd -S "${SQL_INSTANCE}" -E -d ${SQL_DB} -Q "${escaped}" -W -s"|" -h -1`;

        conn.on('ready', () => {
            conn.exec(cmd, (err, stream) => {
                if (err) { conn.end(); return reject(err); }
                let stdout = '';
                let stderr = '';
                stream.on('data', (data) => { stdout += data.toString(); });
                stream.stderr.on('data', (data) => { stderr += data.toString(); });
                stream.on('close', () => {
                    conn.end();
                    if (stderr && stderr.includes('Msg ')) {
                        return reject(new Error(stderr.trim()));
                    }
                    if (stdout.includes('Msg ') && stdout.includes('Level ')) {
                        return reject(new Error(stdout.trim()));
                    }
                    resolve(stdout.trim());
                });
            });
        });

        conn.on('error', reject);

        const config = {
            host: ISC_HOST,
            port: 22,
            username: ISC_USER,
            readyTimeout: 10000,
        };

        if (process.env.ISC_SSH_KEY) {
            config.privateKey = process.env.ISC_SSH_KEY;
        } else {
            config.privateKey = fs.readFileSync(ISC_KEY_PATH, 'utf8');
        }

        conn.connect(config);
    });
}

function parseSqlOutput(output, columns) {
    const lines = output.split('\n')
        .map(l => l.replace(/\r/g, '').trim())
        .filter(l => l && !l.startsWith('---') && !l.includes('rows affected') && !l.startsWith('Changed database'));
    return lines.map(line => {
        const values = line.replace(/\|$/, '').split('|').map(v => v.trim());
        const row = {};
        columns.forEach((col, i) => {
            const val = values[i];
            row[col] = (val === 'NULL' || val === undefined || val === '') ? null : val;
        });
        return row;
    });
}

/**
 * Buscar documento por tipo y numero
 * @param {string} docType - Prefijo: 'FEL' para facturas, 'COT' para cotizaciones
 * @param {string} docNumber - Numero del documento
 */
async function getDocument(docType, docNumber) {
    const typeFilter = docType === 'FEL'
        ? "d.CODDOC IN ('FEL01','FEL02','FEL03','FEL04','FEL05','FEL06','FEL07','FEL08','FEL09','FEL10','FEL11','FEL12','FEL13')"
        : "d.CODDOC LIKE 'COT%'";

    const headerQuery = `SELECT d.CODDOC, d.DOC_NUMERO, d.DOC_FECHA, d.DOC_NOMREF, d.NITCLIE, d.DOC_TOTALVENTA, d.DOC_IVA, d.DOC_SUBTOTAL, d.DOC_ESTATUS, d.DOC_OBS, d.DOC_SERIE, d.FIRMAELECTRONICA, d.CODVEN, d.DOC_CONTADOCREDITO, d.DOC_DIASCREDITO, d.USUARIO, v.NOMVEN, td.DESDOC, c.DIRCLIE, c.TELCLIE, d.DOC_SUBTOTALIVA, d.DOC_DESCUENTOTOTAL, d.DOC_REFFACTURA, d.IDELECTRONICA FROM Documentos d LEFT JOIN Vendedores v ON d.EMP_NIT = v.EMP_NIT AND d.CODVEN = v.CODVEN LEFT JOIN Tipodocumentos td ON d.EMP_NIT = td.EMP_NIT AND d.CODDOC = td.CODDOC LEFT JOIN Clientes c ON d.EMP_NIT = c.EMP_NIT AND d.NITCLIE = c.NITCLIE WHERE d.EMP_NIT = '${ISC_EMP_NIT}' AND ${typeFilter} AND LTRIM(RTRIM(d.DOC_NUMERO)) = '${docNumber}' AND d.DOC_ESTATUS = 'I' ORDER BY d.DOC_FECHA DESC`;

    const headerCols = ['coddoc', 'doc_numero', 'doc_fecha', 'doc_nomref', 'nitclie', 'doc_totalventa', 'doc_iva', 'doc_subtotal', 'doc_estatus', 'doc_obs', 'doc_serie', 'firma_electronica', 'codven', 'contado_credito', 'dias_credito', 'usuario', 'vendedor', 'tipo_doc', 'direccion', 'tel', 'subtotal_sin_iva', 'descuento_total', 'no_factura', 'fecha_certificacion'];

    const headerOutput = await execSqlCmd(headerQuery);
    if (!headerOutput || headerOutput.includes('(0 rows affected)')) {
        return null;
    }

    const headers = parseSqlOutput(headerOutput, headerCols);
    if (headers.length === 0) return null;

    const doc = headers[0];

    const itemsQuery = `SELECT dp.DOC_ITEM, dp.CODPROD, dp.DESCRIPCION, dp.CANTIDAD, dp.CODMEDIDA, dp.PRECIO, dp.TOTALPRECIO, dp.DESCUENTOPROD, dp.VALORIVA, p.DESPROD FROM Docproductos dp LEFT JOIN Productos p ON dp.EMP_NIT = p.EMP_NIT AND dp.CODPROD = p.CODPROD WHERE dp.EMP_NIT = '${ISC_EMP_NIT}' AND dp.CODDOC = '${doc.coddoc}' AND LTRIM(RTRIM(dp.DOC_NUMERO)) = '${docNumber}' ORDER BY dp.DOC_ITEM`;

    const itemsCols = ['item', 'codprod', 'descripcion', 'cantidad', 'codmedida', 'precio', 'total_precio', 'descuento', 'iva', 'producto_nombre'];

    const itemsOutput = await execSqlCmd(itemsQuery);
    const items = itemsOutput ? parseSqlOutput(itemsOutput, itemsCols) : [];

    return {
        header: doc,
        items: items,
        type: docType === 'FEL' ? 'factura' : 'cotizacion',
    };
}

/**
 * Buscar documento por numero sin especificar tipo (busca en todos)
 */
async function searchDocument(docNumber) {
    const query = `SELECT d.CODDOC, d.DOC_NUMERO, d.DOC_FECHA, d.DOC_NOMREF, d.NITCLIE, d.DOC_TOTALVENTA, d.DOC_ESTATUS, td.DESDOC as TIPO_DOC FROM Documentos d LEFT JOIN Tipodocumentos td ON d.EMP_NIT = td.EMP_NIT AND d.CODDOC = td.CODDOC WHERE d.EMP_NIT = '${ISC_EMP_NIT}' AND LTRIM(RTRIM(d.DOC_NUMERO)) = '${docNumber}' AND d.DOC_ESTATUS = 'I' ORDER BY d.DOC_FECHA DESC`;

    const cols = ['coddoc', 'doc_numero', 'doc_fecha', 'doc_nomref', 'nitclie', 'doc_totalventa', 'doc_estatus', 'tipo_doc'];

    const output = await execSqlCmd(query);
    if (!output || output.includes('(0 rows affected)')) return [];

    return parseSqlOutput(output, cols);
}

module.exports = { getDocument, searchDocument, execSqlCmd, parseSqlOutput };
