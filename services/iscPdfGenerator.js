/**
 * ISC PDF Generator — Korea Autos
 * Genera PDFs de cotizaciones y facturas con el mismo formato que ISC/Crystal Reports.
 */

const PDFDocument = require('pdfkit');
const path = require('path');
const { numberToWords } = require('./numberToWords');

const LOGO_PATH = path.join(__dirname, '..', 'assets', 'korea-logo.jpg');

const COMPANY = {
    address: '9A CALLE 18-15 Zona 11 EL MIRADOR GUATEMALA GUATEMALA',
    phone: '41499259 -',
};

const MONTHS = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];

function formatDate(dateStr) {
    const d = new Date(dateStr);
    return `${d.getDate()} / ${MONTHS[d.getMonth()]} / ${d.getFullYear()}`;
}

function formatMoney(val) {
    const n = parseFloat(val) || 0;
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatQty(val) {
    const n = parseFloat(val) || 0;
    return n.toFixed(2);
}

/**
 * Genera un PDF de cotización o factura
 * @param {object} docData - { header, items, type, vendorName, tipoDoc }
 * @returns {Promise<Buffer>} PDF buffer
 */
function generateDocumentPdf(docData) {
    return new Promise((resolve, reject) => {
        const { header, items, tipoDoc } = docData;
        const doc = new PDFDocument({ size: 'LETTER', margins: { top: 40, bottom: 40, left: 50, right: 50 } });
        const buffers = [];

        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
        const leftX = doc.page.margins.left;
        const rightX = doc.page.width - doc.page.margins.right;

        // --- HEADER ---
        try { doc.image(LOGO_PATH, leftX, 40, { width: 140 }); } catch (e) { /* logo not found */ }

        doc.font('Helvetica').fontSize(9);
        doc.text(COMPANY.address, leftX + 160, 45, { width: 350 });
        doc.text(`TELEFAX:   ${COMPANY.phone}`, leftX + 160, 60);

        // Document type + number
        const docTitle = (tipoDoc || 'COTIZACION A CLIENTES').toUpperCase();
        const docNumber = (header.doc_numero || '').trim();
        doc.font('Helvetica-Bold').fontSize(11);
        doc.text(`${docTitle}     No.     ${docNumber}`, leftX + 160, 80, { width: 350 });

        // --- CLIENT INFO ---
        const infoY = 115;
        doc.font('Helvetica-Bold').fontSize(9);

        doc.text('FECHA:', leftX, infoY);
        doc.font('Helvetica').text(formatDate(header.doc_fecha), leftX + 60, infoY);
        doc.font('Helvetica-Bold').text('NIT:', leftX + 350, infoY);
        doc.font('Helvetica').text(header.nitclie || '', leftX + 385, infoY);

        doc.font('Helvetica-Bold').text('CLIENTE:', leftX, infoY + 15);
        doc.font('Helvetica').text(header.doc_nomref || '', leftX + 60, infoY + 15, { width: 280 });
        doc.font('Helvetica-Bold').text('TEL:', leftX + 350, infoY + 15);
        doc.font('Helvetica').text(header.tel || '', leftX + 385, infoY + 15);

        doc.font('Helvetica-Bold').text('DIRECCION:', leftX, infoY + 30);
        doc.font('Helvetica').text(header.direccion || 'CIUDAD', leftX + 70, infoY + 30);

        doc.font('Helvetica-Bold').text('VENDEDOR:', leftX, infoY + 45);
        doc.font('Helvetica').text(header.vendedor || '', leftX + 70, infoY + 45);

        // --- TABLE HEADER ---
        const tableY = infoY + 75;
        const colX = {
            cantidad: leftX,
            codigo: leftX + 55,
            descripcion: leftX + 135,
            precio: leftX + 370,
            subtotal: leftX + 440,
        };

        doc.moveTo(leftX, tableY - 5).lineTo(rightX, tableY - 5).lineWidth(0.5).stroke();
        doc.font('Helvetica-Bold').fontSize(8);
        doc.text('CANTIDAD', colX.cantidad, tableY, { width: 50, align: 'right' });
        doc.text('CODIGO', colX.codigo, tableY);
        doc.text('DESCRIPCION', colX.descripcion, tableY);
        doc.text('PRECIO', colX.precio, tableY, { width: 65, align: 'right' });
        doc.text('SUBTOTAL', colX.subtotal, tableY, { width: 65, align: 'right' });
        doc.moveTo(leftX, tableY + 12).lineTo(rightX, tableY + 12).lineWidth(0.5).stroke();

        // --- ITEMS ---
        let y = tableY + 20;
        doc.font('Helvetica').fontSize(8);

        for (const item of items) {
            if (y > doc.page.height - 120) {
                doc.addPage();
                y = doc.page.margins.top + 20;
            }

            doc.text(formatQty(item.cantidad), colX.cantidad, y, { width: 50, align: 'right' });
            doc.text(item.codprod || '', colX.codigo, y);
            doc.text(item.descripcion || '', colX.descripcion, y, { width: 230 });
            doc.text(formatMoney(item.precio), colX.precio, y, { width: 65, align: 'right' });
            doc.text(formatMoney(item.total_precio), colX.subtotal, y, { width: 65, align: 'right' });

            y += 14;
        }

        // --- TOTAL ---
        y += 20;
        const total = parseFloat(header.doc_totalventa) || 0;
        const totalWords = numberToWords(total);

        doc.font('Helvetica').fontSize(8);
        doc.text(`** ${totalWords} **`, leftX, y, { width: 350 });

        doc.font('Helvetica-Bold').fontSize(9);
        doc.text('TOTAL:', colX.precio - 10, y, { width: 75, align: 'right' });
        doc.moveTo(colX.subtotal, y + 12).lineTo(rightX, y + 12).lineWidth(0.5).stroke();
        doc.text(formatMoney(total), colX.subtotal, y, { width: 65, align: 'right' });

        // --- FOOTER ---
        y += 35;
        doc.font('Helvetica-Bold').fontSize(9);
        doc.text(`HECHO POR:   ${(header.usuario || '').trim()}`, leftX, y);

        doc.end();
    });
}

module.exports = { generateDocumentPdf };
