/**
 * ISC Controller — Korea Autos
 * Endpoints para consultar documentos (facturas, cotizaciones) del sistema ISC.
 */

const { getDocument, searchDocument } = require('../services/iscService');
const { generateDocumentPdf } = require('../services/iscPdfGenerator');
const s3Service = require('../services/s3Service');
const sequelize = require('../components/conn_sqlz');
const initModels = require('../src/modelKorea/init-models');
const models = initModels(sequelize);

async function searchDocumentByNumber(req, res, next) {
    try {
        const { number } = req.params;
        if (!number || number.trim() === '') {
            return res.status(400).json({ success: false, message: 'Numero de documento requerido' });
        }

        const sanitized = number.replace(/[^0-9]/g, '');
        const results = await searchDocument(sanitized);

        return res.json({ success: true, payload: results });
    } catch (err) {
        console.error('[ISC] Error buscando documento:', err.message);
        return res.status(500).json({ success: false, message: 'Error consultando ISC' });
    }
}

async function getDocumentDetail(req, res, next) {
    try {
        const { type, number } = req.params;
        if (!type || !number) {
            return res.status(400).json({ success: false, message: 'Tipo y numero de documento requeridos' });
        }

        const validTypes = ['FEL', 'COT'];
        const upperType = type.toUpperCase();
        if (!validTypes.includes(upperType)) {
            return res.status(400).json({ success: false, message: 'Tipo invalido. Usar FEL o COT' });
        }

        const sanitized = number.replace(/[^0-9]/g, '');
        const doc = await getDocument(upperType, sanitized);

        if (!doc) {
            return res.status(404).json({ success: false, message: 'Documento no encontrado' });
        }

        return res.json({ success: true, payload: doc });
    } catch (err) {
        console.error('[ISC] Error obteniendo documento:', err.message);
        return res.status(500).json({ success: false, message: 'Error consultando ISC' });
    }
}

async function getDocumentPdf(req, res, next) {
    try {
        const { type, number } = req.params;
        if (!type || !number) {
            return res.status(400).json({ success: false, message: 'Tipo y numero de documento requeridos' });
        }

        const validTypes = ['FEL', 'COT'];
        const upperType = type.toUpperCase();
        if (!validTypes.includes(upperType)) {
            return res.status(400).json({ success: false, message: 'Tipo invalido. Usar FEL o COT' });
        }

        const sanitized = number.replace(/[^0-9]/g, '');
        const doc = await getDocument(upperType, sanitized);

        if (!doc) {
            return res.status(404).json({ success: false, message: 'Documento no encontrado' });
        }

        const pdfBuffer = await generateDocumentPdf({
            header: doc.header,
            items: doc.items,
            type: doc.type,
            tipoDoc: doc.header.tipo_doc,
        });

        const filename = `${upperType}_${sanitized}.pdf`;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        res.setHeader('Content-Length', pdfBuffer.length);
        return res.send(pdfBuffer);
    } catch (err) {
        console.error('[ISC] Error generando PDF:', err.message);
        return res.status(500).json({ success: false, message: 'Error generando PDF' });
    }
}

async function importToOrder(req, res, next) {
    try {
        const { orderId } = req.params;
        const { docNumber } = req.body;

        if (!orderId || !docNumber) {
            return res.status(400).json({ success: false, message: 'orderId y docNumber son requeridos' });
        }

        const sanitized = docNumber.toString().replace(/[^0-9]/g, '');

        // Search across all doc types to find the document
        const results = await searchDocument(sanitized);
        if (!results || results.length === 0) {
            return res.status(404).json({ success: false, message: 'Documento no encontrado en ISC' });
        }

        // Determine type from first result
        const coddoc = results[0].coddoc || '';
        const docType = coddoc.startsWith('FEL') ? 'FEL' : 'COT';

        const doc = await getDocument(docType, sanitized);
        if (!doc) {
            return res.status(404).json({ success: false, message: 'No se pudo obtener detalle del documento' });
        }

        const pdfBuffer = await generateDocumentPdf({
            header: doc.header,
            items: doc.items,
            type: doc.type,
            tipoDoc: doc.header.tipo_doc,
        });

        const filename = `${docType}_${sanitized}.pdf`;
        const s3Result = await s3Service.uploadFile(pdfBuffer, filename, 'application/pdf', parseInt(orderId));

        const record = await models.Quotation_File.create({
            order_id: parseInt(orderId),
            original_name: filename,
            stored_name: s3Result.storedName,
            file_type: 'pdf',
            s3_path: s3Result.s3Path,
            create_date: new Date(),
        });

        return res.json({ success: true, payload: record });
    } catch (err) {
        console.error('[ISC] Error importando documento:', err.message);
        return res.status(500).json({ success: false, message: 'Error importando documento de ISC' });
    }
}

module.exports = { searchDocumentByNumber, getDocumentDetail, getDocumentPdf, importToOrder };
