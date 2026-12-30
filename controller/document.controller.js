const s3Service = require('../services/s3Service')
const crypto = require('crypto')
const sequelize = require('../components/conn_sqlz');
const initModels = require("../src/modelKorea/init-models");
const models = initModels(sequelize);
const { generateChecklistPdf, generateReceptionUnifiedPdf } = require('../services/pdfGenerator');

// ─── ORDER DOCUMENT ───

exports.uploadOrderDocument = async (req, res, next) => {
    try {
        if (!req.file) {
            res.json({ success: false, payload: 'No se recibio archivo' })
            return
        }

        const orderId = parseInt(req.body.order_id)
        const documentTypeId = parseInt(req.body.document_type_id)

        if (!orderId || !documentTypeId) {
            res.json({ success: false, payload: 'order_id y document_type_id son requeridos' })
            return
        }

        const s3Result = await s3Service.uploadFile(
            req.file.buffer,
            req.file.originalname,
            req.file.mimetype,
            orderId
        )

        const record = await models.Order_Document.create({
            order_id: orderId,
            document_type_id: documentTypeId,
            original_name: s3Result.originalName,
            stored_name: s3Result.storedName,
            file_type: s3Result.fileType,
            s3_path: s3Result.s3Path,
            create_date: new Date()
        })

        res.json({ success: true, payload: record })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.getOrderDocuments = async (req, res, next) => {
    try {
        const where = { order_id: req.params.orderId, status: 1 }

        if (req.query.type) {
            where.document_type_id = parseInt(req.query.type)
        }

        const result = await models.Order_Document.findAll({
            where,
            include: [
                { model: models.Order_Document_Type, as: 'document_type' }
            ],
            order: [['create_date', 'DESC']]
        })
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.deleteOrderDocument = async (req, res, next) => {
    try {
        const result = await models.Order_Document.update(
            { status: 0 },
            { where: { id: req.params.id } }
        )
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.getDocumentTypes = async (req, res, next) => {
    try {
        const result = await models.Order_Document_Type.findAll({
            where: { status: 1 },
            order: [['id', 'ASC']]
        })
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// ─── ORDER INVOICE ───

exports.createOrderInvoice = async (req, res, next) => {
    try {
        const orderId = parseInt(req.body.order_id)
        if (!orderId) return res.json({ success: false, payload: 'order_id es requerido' })

        let s3Path = null
        let fileName = null

        if (req.file) {
            const s3Result = await s3Service.uploadFile(
                req.file.buffer,
                req.file.originalname,
                req.file.mimetype,
                orderId
            )
            s3Path = s3Result.s3Path
            fileName = s3Result.originalName
        }

        const record = await models.Order_Invoice.create({
            order_id: orderId,
            invoice_number: req.body.invoice_number,
            invoice_date: req.body.invoice_date,
            amount_without_iva: parseFloat(req.body.amount_without_iva),
            amount_with_iva: parseFloat(req.body.amount_with_iva),
            s3_path: s3Path,
            file_name: fileName,
            create_date: new Date()
        })

        res.json({ success: true, payload: record })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.getOrderInvoice = async (req, res, next) => {
    try {
        const result = await models.Order_Invoice.findAll({
            where: { order_id: req.params.orderId, status: 1 },
            order: [['create_date', 'DESC']]
        })
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.updateOrderInvoice = async (req, res, next) => {
    try {
        const invoiceId = parseInt(req.params.id)
        const updateData = {
            invoice_number: req.body.invoice_number,
            invoice_date: req.body.invoice_date,
            amount_without_iva: parseFloat(req.body.amount_without_iva),
            amount_with_iva: parseFloat(req.body.amount_with_iva),
        }

        if (req.file) {
            const existing = await models.Order_Invoice.findByPk(invoiceId)
            if (!existing) return res.json({ success: false, payload: 'Factura no encontrada' })

            const s3Result = await s3Service.uploadFile(
                req.file.buffer,
                req.file.originalname,
                req.file.mimetype,
                existing.order_id
            )
            updateData.s3_path = s3Result.s3Path
            updateData.file_name = s3Result.originalName
        }

        const result = await models.Order_Invoice.update(updateData, { where: { id: invoiceId } })
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.deleteOrderInvoice = async (req, res, next) => {
    try {
        const result = await models.Order_Invoice.update(
            { status: 0 },
            { where: { id: req.params.id } }
        )
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// ─── ORDER COMMENT ───

exports.createOrderComment = async (req, res, next) => {
    try {
        const record = await models.Order_Comment.create({
            order_id: req.body.order_id,
            main_symptom: req.body.main_symptom,
            when_cold: req.body.when_cold ? 1 : 0,
            when_hot: req.body.when_hot ? 1 : 0,
            when_running: req.body.when_running ? 1 : 0,
            when_idle: req.body.when_idle ? 1 : 0,
            when_intermittent: req.body.when_intermittent ? 1 : 0,
            since_when: req.body.since_when,
            previously_repaired: req.body.previously_repaired ? 1 : 0,
            repair_detail: req.body.repair_detail,
            dashboard_light: req.body.dashboard_light ? 1 : 0,
            dashboard_light_which: req.body.dashboard_light_which,
            urgency_level: req.body.urgency_level || 'BAJO',
            advisor_observations: req.body.advisor_observations || null,
            create_date: new Date()
        })
        res.json({ success: true, payload: record })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.getOrderComment = async (req, res, next) => {
    try {
        const result = await models.Order_Comment.findOne({
            where: { order_id: req.params.orderId, status: 1 },
            order: [['create_date', 'DESC']]
        })
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.updateOrderComment = async (req, res, next) => {
    try {
        const result = await models.Order_Comment.update({
            main_symptom: req.body.main_symptom,
            when_cold: req.body.when_cold ? 1 : 0,
            when_hot: req.body.when_hot ? 1 : 0,
            when_running: req.body.when_running ? 1 : 0,
            when_idle: req.body.when_idle ? 1 : 0,
            when_intermittent: req.body.when_intermittent ? 1 : 0,
            since_when: req.body.since_when,
            previously_repaired: req.body.previously_repaired ? 1 : 0,
            repair_detail: req.body.repair_detail,
            dashboard_light: req.body.dashboard_light ? 1 : 0,
            dashboard_light_which: req.body.dashboard_light_which,
            urgency_level: req.body.urgency_level || 'BAJO',
            advisor_observations: req.body.advisor_observations || null,
        }, { where: { id: req.params.id } })
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// ─── PDF GENERATION ───

exports.generateReceptionPdfs = async (req, res, next) => {
    try {
        const orderId = parseInt(req.params.orderId)

        const order = await models.Order_Header.findOne({
            where: { id: orderId },
            include: [
                { model: models.Client, as: 'client' },
                { model: models.Vehicle, as: 'vehicule', include: [{ model: models.Vehicle_Brand, as: 'vehicule_brand' }] },
            ]
        })

        if (!order) {
            return res.json({ success: false, payload: 'Orden no encontrada' })
        }

        const comment = await models.Order_Comment.findOne({
            where: { order_id: orderId, status: 1 },
            order: [['create_date', 'DESC']]
        })

        if (!comment) {
            return res.json({ success: false, payload: 'No hay comentarios registrados para esta orden' })
        }

        // Load signature image from S3 (type 2)
        let signatureBuffer = null
        const sigDoc = await models.Order_Document.findOne({
            where: { order_id: orderId, document_type_id: 2, status: 1 },
            order: [['create_date', 'DESC']]
        })
        if (sigDoc) {
            try {
                const fetch = require('https')
                signatureBuffer = await new Promise((resolve, reject) => {
                    fetch.get(sigDoc.s3_path, (response) => {
                        const chunks = []
                        response.on('data', c => chunks.push(c))
                        response.on('end', () => resolve(Buffer.concat(chunks)))
                        response.on('error', reject)
                    }).on('error', reject)
                })
            } catch (e) {
                console.log('Could not load signature:', e.message)
            }
        }

        // Soft-delete existing PDFs (types 3, 4)
        await models.Order_Document.update(
            { status: 0 },
            { where: { order_id: orderId, document_type_id: [3, 4], status: 1 } }
        )

        const orderData = order.toJSON()
        const commentData = comment.toJSON()

        // Generate unified PDF (comentarios + términos in one document)
        const unifiedPdf = await generateReceptionUnifiedPdf({ order: orderData, comment: commentData, signatureBuffer })

        const unifiedS3 = await s3Service.uploadFile(unifiedPdf, `recepcion_vehiculo_${orderId}.pdf`, 'application/pdf', orderId)

        const unifiedDoc = await models.Order_Document.create({
            order_id: orderId, document_type_id: 3,
            original_name: unifiedS3.originalName, stored_name: unifiedS3.storedName,
            file_type: 'application/pdf', s3_path: unifiedS3.s3Path, create_date: new Date()
        })

        res.json({ success: true, payload: { reception: unifiedDoc } })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// ─── REMOTE SIGNATURE ───

exports.generateSignatureToken = async (req, res, next) => {
    try {
        const orderId = parseInt(req.params.orderId)
        const order = await models.Order_Header.findByPk(orderId)
        if (!order) return res.json({ success: false, payload: 'Orden no encontrada' })

        // Invalidate previous tokens for this order
        await models.Signature_Token.update(
            { status: 0 },
            { where: { order_id: orderId, status: 1 } }
        )

        // Generate random token
        const token = crypto.randomBytes(32).toString('hex')
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000) // 48 hours

        const record = await models.Signature_Token.create({
            order_id: orderId,
            token: token,
            expires_at: expiresAt,
            create_date: new Date()
        })

        res.json({ success: true, payload: { token: record.token, expires_at: record.expires_at } })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// PUBLIC — no auth required
exports.getSignatureData = async (req, res, next) => {
    try {
        const token = req.params.token

        const sigToken = await models.Signature_Token.findOne({
            where: { token, status: 1 }
        })

        if (!sigToken) return res.json({ success: false, payload: 'Token invalido o expirado' })
        if (new Date() > new Date(sigToken.expires_at)) return res.json({ success: false, payload: 'El link ha expirado. Solicite uno nuevo.' })
        if (sigToken.signed_at) return res.json({ success: false, payload: 'Este documento ya fue firmado.' })

        // Load order info
        const order = await models.Order_Header.findOne({
            where: { id: sigToken.order_id },
            include: [
                { model: models.Client, as: 'client' },
                { model: models.Vehicle, as: 'vehicule', include: [{ model: models.Vehicle_Brand, as: 'vehicule_brand' }] },
                { model: models.Vendor, as: 'vendor' },
                { model: models.Technical, as: 'technical' },
            ]
        })

        // Load quotation file
        const quotationFile = await models.Quotation_File.findOne({
            where: { order_id: sigToken.order_id, status: 1 },
            order: [['create_date', 'DESC']]
        })

        res.json({
            success: true,
            payload: {
                order: order,
                expires_at: sigToken.expires_at,
                quotation: quotationFile ? { url: quotationFile.s3_path, name: quotationFile.original_name, type: quotationFile.file_type } : null,
            }
        })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// PUBLIC — no auth required
exports.submitRemoteSignature = async (req, res, next) => {
    try {
        const token = req.params.token

        const sigToken = await models.Signature_Token.findOne({
            where: { token, status: 1 }
        })

        if (!sigToken) return res.json({ success: false, payload: 'Token invalido o expirado' })
        if (new Date() > new Date(sigToken.expires_at)) return res.json({ success: false, payload: 'El link ha expirado.' })
        if (sigToken.signed_at) return res.json({ success: false, payload: 'Ya fue firmado.' })

        if (!req.file) return res.json({ success: false, payload: 'No se recibio la firma' })

        // Upload signature to S3
        const s3Result = await s3Service.uploadFile(
            req.file.buffer,
            `firma_autorizacion_${sigToken.order_id}.png`,
            'image/png',
            sigToken.order_id
        )

        // Save as Order_Document (type 1 = signature_authorization)
        await models.Order_Document.create({
            order_id: sigToken.order_id,
            document_type_id: 1,
            original_name: s3Result.originalName,
            stored_name: s3Result.storedName,
            file_type: 'image/png',
            s3_path: s3Result.s3Path,
            create_date: new Date()
        })

        // Mark token as signed
        await models.Signature_Token.update(
            { signed_at: new Date() },
            { where: { id: sigToken.id } }
        )

        // Advance order to status 4 (Autorizacion) if currently at 3
        const order = await models.Order_Header.findByPk(sigToken.order_id)
        if (order && order.status === 3) {
            const now = new Date()
            await models.Order_Status_Log.update(
                { end_date: now, description: 'Autorizado por el cliente con firma remota' },
                { where: { order_id: sigToken.order_id, end_date: null } }
            )
            await models.Order_Status_Log.create({
                order_id: sigToken.order_id,
                status: 4,
                start_date: now,
                create_date: now
            })
            await models.Order_Header.update(
                { status: 4, update_date: now },
                { where: { id: sigToken.order_id } }
            )
        }

        // Generate authorization PDF
        let documentUrls = []
        try {
            const fullOrder = await models.Order_Header.findOne({
                where: { id: sigToken.order_id },
                include: [
                    { model: models.Client, as: 'client' },
                    { model: models.Vehicle, as: 'vehicule', include: [{ model: models.Vehicle_Brand, as: 'vehicule_brand' }] },
                ]
            })

            // Load quotation file buffer (if image)
            let quotationBuffer = null
            let quotationType = null
            const qFile = await models.Quotation_File.findOne({
                where: { order_id: sigToken.order_id, status: 1 },
                order: [['create_date', 'DESC']]
            })
            if (qFile) {
                quotationType = qFile.file_type
                if (qFile.file_type.startsWith('image/')) {
                    try {
                        const https = require('https')
                        quotationBuffer = await new Promise((resolve, reject) => {
                            https.get(qFile.s3_path, (response) => {
                                const chunks = []
                                response.on('data', c => chunks.push(c))
                                response.on('end', () => resolve(Buffer.concat(chunks)))
                                response.on('error', reject)
                            }).on('error', reject)
                        })
                    } catch (e) { console.log('Could not load quotation image:', e.message) }
                }
            }

            // Soft-delete existing authorization PDFs (type 5)
            await models.Order_Document.update(
                { status: 0 },
                { where: { order_id: sigToken.order_id, document_type_id: 5, status: 1 } }
            )

            const orderData = fullOrder.toJSON()
            const { generateAuthorizationPdf } = require('../services/pdfGenerator')
            const authPdf = await generateAuthorizationPdf({
                order: orderData,
                signatureBuffer: req.file.buffer,
                quotationBuffer,
                quotationType
            })

            const authS3 = await s3Service.uploadFile(authPdf, `autorizacion_${sigToken.order_id}.pdf`, 'application/pdf', sigToken.order_id)

            await models.Order_Document.create({
                order_id: sigToken.order_id, document_type_id: 5,
                original_name: authS3.originalName, stored_name: authS3.storedName,
                file_type: 'application/pdf', s3_path: authS3.s3Path, create_date: new Date()
            })

            documentUrls = [
                { name: 'Autorización de servicios', url: authS3.s3Path },
            ]
        } catch (e) {
            console.log('Error generating authorization PDF:', e.message)
        }

        res.json({ success: true, payload: { message: 'Firma registrada exitosamente', documents: documentUrls } })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// ─── ORDER CHECKLIST ───

exports.createOrderChecklist = async (req, res, next) => {
    try {
        const record = await models.Order_Checklist.create({
            order_id: req.body.order_id,
            // Niveles generales
            oil_motor: req.body.oil_motor,
            oil_gearbox: req.body.oil_gearbox,
            oil_mechanical: req.body.oil_mechanical,
            oil_steering: req.body.oil_steering,
            oil_differential: req.body.oil_differential,
            coolant: req.body.coolant,
            windshield_fluid: req.body.windshield_fluid,
            brake_fluid: req.body.brake_fluid,
            car_wash: req.body.car_wash,
            // Aros y neumaticos
            bolts: req.body.bolts,
            studs: req.body.studs,
            bolts_torqued: req.body.bolts_torqued,
            rim_caps: req.body.rim_caps,
            rim_condition: req.body.rim_condition,
            tire_condition: req.body.tire_condition,
            spare_tire: req.body.spare_tire,
            tools: req.body.tools,
            // Accesorios y testigos
            check_engine: req.body.check_engine,
            abs_light: req.body.abs_light,
            airbag_light: req.body.airbag_light,
            tpms_light: req.body.tpms_light,
            anti_skid: req.body.anti_skid,
            other_lights: req.body.other_lights,
            other_lights_detail: req.body.other_lights_detail,
            // Confirmacion
            spare_parts_delivered: req.body.spare_parts_delivered ? 1 : 0,
            // Datos adicionales
            invoice_number: req.body.invoice_number,
            delivery_time: req.body.delivery_time,
            observations: req.body.observations,
            create_date: new Date()
        })
        res.json({ success: true, payload: record })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.getOrderChecklist = async (req, res, next) => {
    try {
        const result = await models.Order_Checklist.findOne({
            where: { order_id: req.params.orderId, status: 1 },
            order: [['create_date', 'DESC']]
        })
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

exports.updateOrderChecklist = async (req, res, next) => {
    try {
        const result = await models.Order_Checklist.update({
            oil_motor: req.body.oil_motor,
            oil_gearbox: req.body.oil_gearbox,
            oil_mechanical: req.body.oil_mechanical,
            oil_steering: req.body.oil_steering,
            oil_differential: req.body.oil_differential,
            coolant: req.body.coolant,
            windshield_fluid: req.body.windshield_fluid,
            brake_fluid: req.body.brake_fluid,
            car_wash: req.body.car_wash,
            bolts: req.body.bolts,
            studs: req.body.studs,
            bolts_torqued: req.body.bolts_torqued,
            rim_caps: req.body.rim_caps,
            rim_condition: req.body.rim_condition,
            tire_condition: req.body.tire_condition,
            spare_tire: req.body.spare_tire,
            tools: req.body.tools,
            check_engine: req.body.check_engine,
            abs_light: req.body.abs_light,
            airbag_light: req.body.airbag_light,
            tpms_light: req.body.tpms_light,
            anti_skid: req.body.anti_skid,
            other_lights: req.body.other_lights,
            other_lights_detail: req.body.other_lights_detail,
            spare_parts_delivered: req.body.spare_parts_delivered ? 1 : 0,
            invoice_number: req.body.invoice_number,
            delivery_time: req.body.delivery_time,
            observations: req.body.observations,
        }, { where: { id: req.params.id } })
        res.json({ success: true, payload: result })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// ─── CHECKLIST PDF GENERATION ───

exports.generateChecklistPdf = async (req, res, next) => {
    try {
        const orderId = parseInt(req.params.orderId)

        const order = await models.Order_Header.findOne({
            where: { id: orderId },
            include: [
                { model: models.Client, as: 'client' },
                { model: models.Vehicle, as: 'vehicule', include: [{ model: models.Vehicle_Brand, as: 'vehicule_brand' }] },
                { model: models.Technical, as: 'technical' },
            ]
        })

        if (!order) {
            return res.json({ success: false, payload: 'Orden no encontrada' })
        }

        const checklist = await models.Order_Checklist.findOne({
            where: { order_id: orderId, status: 1 },
            order: [['create_date', 'DESC']]
        })

        if (!checklist) {
            return res.json({ success: false, payload: 'No hay checklist registrado para esta orden' })
        }

        // Load delivery signature (document_type_id 9)
        let signatureBuffer = null
        const sigDoc = await models.Order_Document.findOne({
            where: { order_id: orderId, document_type_id: 9, status: 1 },
            order: [['create_date', 'DESC']]
        })
        if (sigDoc) {
            try {
                const fetch = require('https')
                signatureBuffer = await new Promise((resolve, reject) => {
                    fetch.get(sigDoc.s3_path, (response) => {
                        const chunks = []
                        response.on('data', c => chunks.push(c))
                        response.on('end', () => resolve(Buffer.concat(chunks)))
                        response.on('error', reject)
                    }).on('error', reject)
                })
            } catch (e) {
                console.log('Could not load delivery signature:', e.message)
            }
        }

        // Soft-delete existing checklist PDF (type 8)
        await models.Order_Document.update(
            { status: 0 },
            { where: { order_id: orderId, document_type_id: 8, status: 1 } }
        )

        const orderData = order.toJSON()
        const checklistData = checklist.toJSON()

        const checklistPdf = await generateChecklistPdf({ order: orderData, checklist: checklistData, signatureBuffer })

        const s3Result = await s3Service.uploadFile(checklistPdf, `checklist_salida_${orderId}.pdf`, 'application/pdf', orderId)

        const doc = await models.Order_Document.create({
            order_id: orderId, document_type_id: 8,
            original_name: s3Result.originalName, stored_name: s3Result.storedName,
            file_type: 'application/pdf', s3_path: s3Result.s3Path, create_date: new Date()
        })

        res.json({ success: true, payload: doc })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// ─── REMOTE CHECKOUT SIGNATURE ───

exports.generateCheckoutToken = async (req, res, next) => {
    try {
        const orderId = parseInt(req.params.orderId)
        const order = await models.Order_Header.findByPk(orderId)
        if (!order) return res.json({ success: false, payload: 'Orden no encontrada' })

        // Must have a checklist saved
        const checklist = await models.Order_Checklist.findOne({
            where: { order_id: orderId, status: 1 }
        })
        if (!checklist) return res.json({ success: false, payload: 'Debe llenar el checklist antes de enviar para firma' })

        // Invalidate previous checkout tokens for this order
        await models.Signature_Token.update(
            { status: 0 },
            { where: { order_id: orderId, type: 'checkout', status: 1 } }
        )

        const token = crypto.randomBytes(32).toString('hex')
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000)

        const record = await models.Signature_Token.create({
            order_id: orderId,
            token: token,
            type: 'checkout',
            expires_at: expiresAt,
            create_date: new Date()
        })

        res.json({ success: true, payload: { token: record.token, expires_at: record.expires_at } })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// PUBLIC — no auth required
exports.getCheckoutData = async (req, res, next) => {
    try {
        const token = req.params.token

        const sigToken = await models.Signature_Token.findOne({
            where: { token, type: 'checkout', status: 1 }
        })

        if (!sigToken) return res.json({ success: false, payload: 'Token invalido o expirado' })
        if (new Date() > new Date(sigToken.expires_at)) return res.json({ success: false, payload: 'El link ha expirado. Solicite uno nuevo.' })
        if (sigToken.signed_at) return res.json({ success: false, payload: 'Este documento ya fue firmado.' })

        const order = await models.Order_Header.findOne({
            where: { id: sigToken.order_id },
            include: [
                { model: models.Client, as: 'client' },
                { model: models.Vehicle, as: 'vehicule', include: [{ model: models.Vehicle_Brand, as: 'vehicule_brand' }] },
                { model: models.Technical, as: 'technical' },
            ]
        })

        const checklist = await models.Order_Checklist.findOne({
            where: { order_id: sigToken.order_id, status: 1 },
            order: [['create_date', 'DESC']]
        })

        res.json({
            success: true,
            payload: {
                order: order,
                checklist: checklist,
                expires_at: sigToken.expires_at,
            }
        })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// PUBLIC — no auth required
exports.submitCheckoutSignature = async (req, res, next) => {
    try {
        const token = req.params.token

        const sigToken = await models.Signature_Token.findOne({
            where: { token, type: 'checkout', status: 1 }
        })

        if (!sigToken) return res.json({ success: false, payload: 'Token invalido o expirado' })
        if (new Date() > new Date(sigToken.expires_at)) return res.json({ success: false, payload: 'El link ha expirado.' })
        if (sigToken.signed_at) return res.json({ success: false, payload: 'Ya fue firmado.' })

        if (!req.file) return res.json({ success: false, payload: 'No se recibio la firma' })

        const orderId = sigToken.order_id

        // Upload delivery signature to S3
        const s3Result = await s3Service.uploadFile(
            req.file.buffer,
            `firma_entrega_${orderId}.png`,
            'image/png',
            orderId
        )

        // Soft-delete existing delivery signature (type 9)
        await models.Order_Document.update(
            { status: 0 },
            { where: { order_id: orderId, document_type_id: 9, status: 1 } }
        )

        // Save as Order_Document (type 9 = signature_delivery)
        await models.Order_Document.create({
            order_id: orderId,
            document_type_id: 9,
            original_name: s3Result.originalName,
            stored_name: s3Result.storedName,
            file_type: 'image/png',
            s3_path: s3Result.s3Path,
            create_date: new Date()
        })

        // Mark token as signed
        await models.Signature_Token.update(
            { signed_at: new Date() },
            { where: { id: sigToken.id } }
        )

        // Generate checklist PDF with the new signature
        let pdfUrl = null
        try {
            const order = await models.Order_Header.findOne({
                where: { id: orderId },
                include: [
                    { model: models.Client, as: 'client' },
                    { model: models.Vehicle, as: 'vehicule', include: [{ model: models.Vehicle_Brand, as: 'vehicule_brand' }] },
                    { model: models.Technical, as: 'technical' },
                ]
            })

            const checklist = await models.Order_Checklist.findOne({
                where: { order_id: orderId, status: 1 },
                order: [['create_date', 'DESC']]
            })

            // Load the signature we just uploaded
            const https = require('https')
            const signatureBuffer = await new Promise((resolve, reject) => {
                https.get(s3Result.s3Path, (response) => {
                    const chunks = []
                    response.on('data', c => chunks.push(c))
                    response.on('end', () => resolve(Buffer.concat(chunks)))
                    response.on('error', reject)
                }).on('error', reject)
            })

            // Soft-delete existing checklist PDF (type 8)
            await models.Order_Document.update(
                { status: 0 },
                { where: { order_id: orderId, document_type_id: 8, status: 1 } }
            )

            const orderData = order.toJSON()
            const checklistData = checklist.toJSON()

            const checklistPdf = await generateChecklistPdf({ order: orderData, checklist: checklistData, signatureBuffer })
            const pdfS3 = await s3Service.uploadFile(checklistPdf, `checklist_salida_${orderId}.pdf`, 'application/pdf', orderId)

            await models.Order_Document.create({
                order_id: orderId, document_type_id: 8,
                original_name: pdfS3.originalName, stored_name: pdfS3.storedName,
                file_type: 'application/pdf', s3_path: pdfS3.s3Path, create_date: new Date()
            })

            pdfUrl = pdfS3.s3Path
        } catch (e) {
            console.log('Error generating checklist PDF after remote sign:', e.message)
        }

        res.json({ success: true, payload: { message: 'Firma de entrega registrada exitosamente', pdfUrl } })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// ─── REMOTE RECEPTION ───

exports.generateReceptionToken = async (req, res, next) => {
    try {
        const orderId = parseInt(req.params.orderId)
        const order = await models.Order_Header.findByPk(orderId)
        if (!order) return res.json({ success: false, payload: 'Orden no encontrada' })

        // Invalidate previous reception tokens
        await models.Signature_Token.update(
            { status: 0 },
            { where: { order_id: orderId, type: 'reception', status: 1 } }
        )

        const token = crypto.randomBytes(32).toString('hex')
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000)

        const record = await models.Signature_Token.create({
            order_id: orderId,
            token: token,
            type: 'reception',
            expires_at: expiresAt,
            create_date: new Date()
        })

        res.json({ success: true, payload: { token: record.token, expires_at: record.expires_at } })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// PUBLIC — no auth required
exports.getReceptionData = async (req, res, next) => {
    try {
        const token = req.params.token

        const sigToken = await models.Signature_Token.findOne({
            where: { token, type: 'reception', status: 1 }
        })

        if (!sigToken) return res.json({ success: false, payload: 'Token invalido o expirado' })
        if (new Date() > new Date(sigToken.expires_at)) return res.json({ success: false, payload: 'El link ha expirado. Solicite uno nuevo.' })
        if (sigToken.signed_at) return res.json({ success: false, payload: 'Este formulario ya fue firmado.' })

        const order = await models.Order_Header.findOne({
            where: { id: sigToken.order_id },
            include: [
                { model: models.Client, as: 'client' },
                { model: models.Vehicle, as: 'vehicule', include: [{ model: models.Vehicle_Brand, as: 'vehicule_brand' }] },
                { model: models.Vendor, as: 'vendor' },
                { model: models.Technical, as: 'technical' },
            ]
        })

        // Load existing comment if any
        const comment = await models.Order_Comment.findOne({
            where: { order_id: sigToken.order_id, status: 1 },
            order: [['create_date', 'DESC']]
        })

        // Load inspection files (photos/videos)
        const inspectionFiles = await models.Inspection_File.findAll({
            where: { order_id: sigToken.order_id, status: 1 },
            include: [
                { model: models.Vehicle_Part, as: 'vehicule_part' }
            ],
            order: [['create_date', 'DESC']]
        })

        res.json({
            success: true,
            payload: {
                order: order,
                comment: comment,
                expires_at: sigToken.expires_at,
                inspectionFiles: inspectionFiles,
            }
        })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}

// PUBLIC — no auth required
exports.submitReceptionForm = async (req, res, next) => {
    try {
        const token = req.params.token

        const sigToken = await models.Signature_Token.findOne({
            where: { token, type: 'reception', status: 1 }
        })

        if (!sigToken) return res.json({ success: false, payload: 'Token invalido o expirado' })
        if (new Date() > new Date(sigToken.expires_at)) return res.json({ success: false, payload: 'El link ha expirado.' })
        if (sigToken.signed_at) return res.json({ success: false, payload: 'Ya fue firmado.' })

        if (!req.file) return res.json({ success: false, payload: 'No se recibio la firma' })

        const orderId = sigToken.order_id

        // Save/update comment
        const existingComment = await models.Order_Comment.findOne({
            where: { order_id: orderId, status: 1 }
        })

        const commentData = {
            main_symptom: req.body.main_symptom,
            when_cold: req.body.when_cold == '1' || req.body.when_cold == 'true' ? 1 : 0,
            when_hot: req.body.when_hot == '1' || req.body.when_hot == 'true' ? 1 : 0,
            when_running: req.body.when_running == '1' || req.body.when_running == 'true' ? 1 : 0,
            when_idle: req.body.when_idle == '1' || req.body.when_idle == 'true' ? 1 : 0,
            when_intermittent: req.body.when_intermittent == '1' || req.body.when_intermittent == 'true' ? 1 : 0,
            since_when: req.body.since_when,
            previously_repaired: req.body.previously_repaired == '1' || req.body.previously_repaired == 'true' ? 1 : 0,
            repair_detail: req.body.repair_detail,
            dashboard_light: req.body.dashboard_light == '1' || req.body.dashboard_light == 'true' ? 1 : 0,
            dashboard_light_which: req.body.dashboard_light_which,
            urgency_level: req.body.urgency_level || 'BAJO',
        }

        if (existingComment) {
            await models.Order_Comment.update(commentData, { where: { id: existingComment.id } })
        } else {
            commentData.order_id = orderId
            commentData.create_date = new Date()
            await models.Order_Comment.create(commentData)
        }

        // Upload signature to S3 (type 2 = reception signature)
        const s3Result = await s3Service.uploadFile(
            req.file.buffer,
            `firma_recepcion_${orderId}.png`,
            'image/png',
            orderId
        )

        // Soft-delete existing reception signature
        await models.Order_Document.update(
            { status: 0 },
            { where: { order_id: orderId, document_type_id: 2, status: 1 } }
        )

        await models.Order_Document.create({
            order_id: orderId,
            document_type_id: 2,
            original_name: s3Result.originalName,
            stored_name: s3Result.storedName,
            file_type: 'image/png',
            s3_path: s3Result.s3Path,
            create_date: new Date()
        })

        // Mark token as signed
        await models.Signature_Token.update(
            { signed_at: new Date() },
            { where: { id: sigToken.id } }
        )

        // Generate reception PDFs with the new signature
        let documentUrls = []
        try {
            const comment = await models.Order_Comment.findOne({
                where: { order_id: orderId, status: 1 },
                order: [['create_date', 'DESC']]
            })

            const fullOrder = await models.Order_Header.findOne({
                where: { id: orderId },
                include: [
                    { model: models.Client, as: 'client' },
                    { model: models.Vehicle, as: 'vehicule', include: [{ model: models.Vehicle_Brand, as: 'vehicule_brand' }] },
                ]
            })

            // Load signature buffer
            const https = require('https')
            const signatureBuffer = await new Promise((resolve, reject) => {
                https.get(s3Result.s3Path, (response) => {
                    const chunks = []
                    response.on('data', c => chunks.push(c))
                    response.on('end', () => resolve(Buffer.concat(chunks)))
                    response.on('error', reject)
                }).on('error', reject)
            })

            // Soft-delete existing PDFs
            await models.Order_Document.update(
                { status: 0 },
                { where: { order_id: orderId, document_type_id: [3, 4], status: 1 } }
            )

            const orderData = fullOrder.toJSON()
            const commentObj = comment.toJSON()

            const unifiedPdf = await generateReceptionUnifiedPdf({ order: orderData, comment: commentObj, signatureBuffer })

            const unifiedS3 = await s3Service.uploadFile(unifiedPdf, `recepcion_vehiculo_${orderId}.pdf`, 'application/pdf', orderId)

            await models.Order_Document.create({
                order_id: orderId, document_type_id: 3,
                original_name: unifiedS3.originalName, stored_name: unifiedS3.storedName,
                file_type: 'application/pdf', s3_path: unifiedS3.s3Path, create_date: new Date()
            })

            documentUrls = [
                { name: 'Recepción de vehículo', url: unifiedS3.s3Path },
            ]
        } catch (e) {
            console.log('Error generating reception PDFs:', e.message)
        }

        res.json({ success: true, payload: { message: 'Formulario de recepcion firmado exitosamente', documents: documentUrls } })
    } catch (error) {
        console.log(error)
        res.json({ success: false, payload: error.message || error })
    }
}
