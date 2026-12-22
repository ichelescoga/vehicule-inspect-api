/**
 * ISC Controller — Korea Autos
 * Endpoints para consultar documentos (facturas, cotizaciones) del sistema ISC.
 */

const { getDocument, searchDocument } = require('../services/iscService');
const { generateDocumentPdf } = require('../services/iscPdfGenerator');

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

module.exports = { searchDocumentByNumber, getDocumentDetail, getDocumentPdf };
