/**
 * ISC PDF Generator — Korea Autos
 * Genera PDFs de cotizaciones y facturas con el mismo formato que ISC/Crystal Reports.
 */

const PDFDocument = require('pdfkit');
const path = require('path');
const { numberToWords } = require('./numberToWords');

const LOGO_PATH = path.join(__dirname, '..', 'assets', 'korea-logo.jpg');

const COMPANY = {
    name: 'HE GLOBAL IMPORTS, SOCIEDAD ANONIMA',
    tradeName: 'TALLER DE MECANICA EN GENERAL KOREA AUTOS',
    address: '9A. CALLE 18-15 COLONIA EL MIRADOR 1 APTO. A ZONA 11, GUATEMALA, GUATEMALA',
    addressShort: '9A CALLE 18-15 Zona 11 EL MIRADOR GUATEMALA GUATEMALA',
    phone: '41499259 -',
    nit: '93829329',
};

const MONTHS = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];

function formatDate(dateStr) {
    const d = new Date(dateStr);
    return `${d.getDate()} / ${MONTHS[d.getMonth()]} / ${d.getFullYear()}`;
}

function formatDateSlash(dateStr) {
    const d = new Date(dateStr);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${d.getFullYear()}`;
}

function formatMoney(val) {
    const n = parseFloat(val) || 0;
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatQty(val) {
    const n = parseFloat(val) || 0;
    if (n === Math.floor(n)) return n.toString();
    return n.toFixed(2);
}

const RED = '#CC0000';

/**
 * Genera un PDF de cotización (formato Crystal Reports)
 */
function generateCotizacionPdf(docData) {
    return new Promise((resolve, reject) => {
        const { header, items, tipoDoc } = docData;
        const doc = new PDFDocument({ size: 'LETTER', margins: { top: 40, bottom: 40, left: 50, right: 50 } });
        const buffers = [];

        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        const leftX = doc.page.margins.left;
        const rightX = doc.page.width - doc.page.margins.right;

        // --- HEADER ---
        try { doc.image(LOGO_PATH, leftX, 40, { width: 140 }); } catch (e) { /* logo not found */ }

        doc.font('Helvetica').fontSize(9);
        doc.text(COMPANY.addressShort, leftX + 160, 45, { width: 350 });
        doc.text(`TELEFAX:   ${COMPANY.phone}`, leftX + 160, 60);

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

        // --- TABLE ---
        const tableY = infoY + 75;
        const colX = { cantidad: leftX, codigo: leftX + 55, descripcion: leftX + 135, precio: leftX + 370, subtotal: leftX + 440 };

        doc.moveTo(leftX, tableY - 5).lineTo(rightX, tableY - 5).lineWidth(0.5).stroke();
        doc.font('Helvetica-Bold').fontSize(8);
        doc.text('CANTIDAD', colX.cantidad, tableY, { width: 50, align: 'right' });
        doc.text('CODIGO', colX.codigo, tableY);
        doc.text('DESCRIPCION', colX.descripcion, tableY);
        doc.text('PRECIO', colX.precio, tableY, { width: 65, align: 'right' });
        doc.text('SUBTOTAL', colX.subtotal, tableY, { width: 65, align: 'right' });
        doc.moveTo(leftX, tableY + 12).lineTo(rightX, tableY + 12).lineWidth(0.5).stroke();

        let y = tableY + 20;
        doc.font('Helvetica').fontSize(8);

        for (const item of items) {
            if (y > doc.page.height - 120) { doc.addPage(); y = doc.page.margins.top + 20; }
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
        doc.font('Helvetica').fontSize(8);
        doc.text(`** ${numberToWords(total)} **`, leftX, y, { width: 350 });
        doc.font('Helvetica-Bold').fontSize(9);
        doc.text('TOTAL:', colX.precio - 10, y, { width: 75, align: 'right' });
        doc.moveTo(colX.subtotal, y + 12).lineTo(rightX, y + 12).lineWidth(0.5).stroke();
        doc.text(formatMoney(total), colX.subtotal, y, { width: 65, align: 'right' });

        y += 35;
        doc.font('Helvetica-Bold').fontSize(9);
        doc.text(`HECHO POR:   ${(header.usuario || '').trim()}`, leftX, y);

        doc.end();
    });
}

/**
 * Genera un PDF de factura electrónica (formato FEL/INFILE)
 */
function generateFacturaPdf(docData) {
    return new Promise((resolve, reject) => {
        const { header, items } = docData;
        const doc = new PDFDocument({ size: 'LETTER', margins: { top: 30, bottom: 40, left: 40, right: 40 } });
        const buffers = [];

        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        const leftX = doc.page.margins.left;
        const rightX = doc.page.width - doc.page.margins.right;
        const pageWidth = rightX - leftX;

        // --- FOLIO ---
        doc.font('Helvetica').fontSize(7);
        doc.text('Folio: 1 de     1', rightX - 80, 20, { width: 80, align: 'right' });

        // --- RED BANNER: DOCUMENTO TRIBUTARIO ELECTRÓNICO ---
        const bannerX = rightX - 160;
        const bannerY = 35;
        doc.rect(bannerX, bannerY, 160, 30).fill(RED);
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF');
        doc.text('DOCUMENTO TRIBUTARIO', bannerX, bannerY + 5, { width: 160, align: 'center' });
        doc.text('ELECTRÓNICO', bannerX, bannerY + 16, { width: 160, align: 'center' });
        doc.fillColor('#000000');

        // --- LOGO ---
        try { doc.image(LOGO_PATH, leftX, 35, { width: 160 }); } catch (e) { /* logo not found */ }

        // --- COMPANY INFO (below logo) ---
        const compY = 100;
        doc.font('Helvetica').fontSize(7);
        doc.text(COMPANY.name, leftX, compY, { width: 300 });
        doc.text(COMPANY.tradeName, leftX, compY + 10, { width: 300 });
        doc.text(COMPANY.address, leftX, compY + 20, { width: 300 });

        // --- FACTURA ELECTRONICA BOX (right side) ---
        const felBoxX = rightX - 200;
        const felBoxY = 70;
        doc.font('Helvetica-Bold').fontSize(12).fillColor(RED);
        doc.text('Factura Electrónica', felBoxX, felBoxY, { width: 200 });
        doc.fontSize(10);
        doc.text(`Serie:  ${header.doc_serie || ''}`, felBoxX, felBoxY + 18, { width: 200 });
        doc.text(`No.:    ${header.no_factura || ''}`, felBoxX, felBoxY + 32, { width: 200 });
        doc.fillColor('#000000');

        // Fecha certificacion + Documento interno
        doc.font('Helvetica').fontSize(7);
        const certFecha = header.fecha_certificacion || '';
        doc.text(`Fecha Certificación: ${certFecha}`, felBoxX, felBoxY + 50, { width: 200 });
        const docInterno = `${header.coddoc || ''}-${(header.doc_numero || '').trim()}`;
        doc.text(`Documento Interno: ${docInterno}`, felBoxX, felBoxY + 60, { width: 200 });

        // --- NIT + FECHA empresa ---
        let infoY = compY + 35;
        doc.font('Helvetica').fontSize(8);
        doc.text(`Nit.: ${COMPANY.nit}`, leftX, infoY);
        doc.text(`Fecha:    ${formatDateSlash(header.doc_fecha)}`, leftX + 100, infoY);

        // --- CLIENT INFO BOX ---
        infoY += 18;
        doc.rect(leftX, infoY, pageWidth, 45).lineWidth(0.5).stroke();

        doc.font('Helvetica-Bold').fontSize(8);
        doc.text('Nombre:', leftX + 5, infoY + 5);
        doc.font('Helvetica').text(header.doc_nomref || '', leftX + 55, infoY + 5, { width: 400 });

        doc.font('Helvetica-Bold').text('Dirección:', leftX + 5, infoY + 18);
        doc.font('Helvetica').text(header.direccion || 'CIUDAD', leftX + 55, infoY + 18, { width: 400 });

        doc.font('Helvetica-Bold').text('Nit.:', leftX + 5, infoY + 31);
        doc.font('Helvetica').text(header.nitclie || 'CF', leftX + 55, infoY + 31);

        // --- ITEMS TABLE ---
        const tableY = infoY + 55;
        const colX = {
            codigo: leftX + 5,
            cantidad: leftX + 70,
            descripcion: leftX + 110,
            precio: rightX - 140,
            total: rightX - 65,
        };

        // Table header with border
        doc.rect(leftX, tableY, pageWidth, 16).lineWidth(0.5).stroke();
        doc.font('Helvetica-Bold').fontSize(7).fillColor('#000000');
        doc.text('CÓDIGO', colX.codigo, tableY + 4);
        doc.text('CANT.', colX.cantidad, tableY + 4, { width: 35, align: 'center' });
        doc.text('DESCRIPCIÓN', colX.descripcion, tableY + 4);
        doc.text('PRECIO', colX.precio, tableY + 4, { width: 70, align: 'right' });
        doc.text('TOTAL', colX.total, tableY + 4, { width: 65, align: 'right' });

        // Items
        let y = tableY + 20;
        doc.font('Helvetica').fontSize(7);

        for (const item of items) {
            if (y > doc.page.height - 160) { doc.addPage(); y = doc.page.margins.top + 20; }
            doc.text(item.codprod || '', colX.codigo, y);
            doc.text(formatQty(item.cantidad), colX.cantidad, y, { width: 35, align: 'center' });
            doc.text(item.descripcion || '', colX.descripcion, y, { width: 240 });
            doc.text(`Q ${formatMoney(item.precio)}`, colX.precio, y, { width: 70, align: 'right' });
            doc.text(`Q ${formatMoney(item.total_precio)}`, colX.total, y, { width: 65, align: 'right' });
            y += 13;
        }

        // --- TABLE BORDER (around items area) ---
        const tableBottom = Math.max(y + 10, tableY + 16);
        doc.rect(leftX, tableY + 16, pageWidth, tableBottom - tableY - 16).lineWidth(0.5).stroke();

        // --- SUJETO A PAGOS ---
        y = tableBottom + 10;
        doc.font('Helvetica-Bold').fontSize(8);
        doc.text('SUJETO A PAGOS TRIMESTRALES ISR', leftX, y, { width: pageWidth, align: 'center' });

        // --- TOTALS BOX ---
        y += 18;
        const total = parseFloat(header.doc_totalventa) || 0;
        const subtotalSinIva = parseFloat(header.subtotal_sin_iva) || total;
        const descuento = parseFloat(header.descuento_total) || 0;

        // Total en letras (left)
        doc.rect(leftX, y, pageWidth * 0.55, 40).lineWidth(0.5).stroke();
        doc.font('Helvetica-Bold').fontSize(7);
        doc.text('TOTAL EN LETRAS:', leftX + 5, y + 4);
        doc.font('Helvetica').fontSize(7);
        const totalWords = numberToWords(total);
        // Insert QUETZALES before EXACTOS or CON
        const letrasText = totalWords.includes('EXACTOS')
            ? totalWords.replace(' EXACTOS', ' QUETZALES EXACTOS')
            : totalWords.replace(' CON ', ' QUETZALES CON ');
        doc.text(letrasText, leftX + 5, y + 15, { width: pageWidth * 0.55 - 10 });

        // Subtotal / Descuento / Total (right)
        const totX = leftX + pageWidth * 0.55;
        const totW = pageWidth * 0.45;
        doc.rect(totX, y, totW, 40).lineWidth(0.5).stroke();

        doc.font('Helvetica-Bold').fontSize(8);
        doc.text('SUBTOTAL', totX + 5, y + 4, { width: totW * 0.5 - 10, align: 'right' });
        doc.font('Helvetica').text(`Q ${formatMoney(subtotalSinIva)}`, totX + totW * 0.5, y + 4, { width: totW * 0.5 - 10, align: 'right' });

        doc.font('Helvetica-Bold').text('DESCUENTO', totX + 5, y + 16, { width: totW * 0.5 - 10, align: 'right' });
        doc.font('Helvetica').text(`Q ${formatMoney(descuento)}`, totX + totW * 0.5, y + 16, { width: totW * 0.5 - 10, align: 'right' });

        doc.font('Helvetica-Bold').text('TOTAL', totX + 5, y + 28, { width: totW * 0.5 - 10, align: 'right' });
        doc.font('Helvetica-Bold').text(`Q ${formatMoney(total)}`, totX + totW * 0.5, y + 28, { width: totW * 0.5 - 10, align: 'right' });

        // --- AUTHORIZATION ---
        y += 50;
        doc.rect(leftX, y, pageWidth, 20).fill(RED);
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF');
        doc.text('Número de Autorización:', leftX + 10, y + 5);
        doc.font('Helvetica').text(header.firma_electronica || '', leftX + 150, y + 5, { width: 350 });
        doc.fillColor('#000000');

        // --- CERTIFICADOR ---
        y += 28;
        doc.font('Helvetica').fontSize(8);
        doc.text('Certificador: INFILE, S.A.', leftX, y);
        doc.text('NIT: 12521337', leftX, y + 12);

        doc.end();
    });
}

/**
 * Router: decide qué layout usar según el tipo de documento
 */
function generateDocumentPdf(docData) {
    if (docData.type === 'factura') {
        return generateFacturaPdf(docData);
    }
    return generateCotizacionPdf(docData);
}

module.exports = { generateDocumentPdf };
