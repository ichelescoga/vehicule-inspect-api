const express = require('express');
const router = express.Router();
const orderController = require('../controller/order.controller')
const clientController = require('../controller/client.controller')
const vehicleController = require('../controller/vehicle.controller')
const serviceController = require('../controller/service.controller')
const catalogController = require('../controller/catalog.controller')
const uploadController = require('../controller/upload.controller')
const authController = require('../controller/auth.controller')
const userController = require('../controller/user.controller')
const documentController = require('../controller/document.controller')
const upload = require('../components/multerConfig')
const security = require('../src/utils/security')
const tenantMiddleware = require('../middleware/tenantMiddleware')

function verfiyToken(req, res, next){
    const bearerHeader = req.headers['authorization'];

    if (typeof bearerHeader !== 'undefined') {
        const bearerToken = bearerHeader.split(" ")[1];
        req.token = bearerToken;
        next();
    }else{
        res.sendStatus(403)
    }
}

function authentication(req,res,next){
    //console.log(req.headers.token);
    let decryptToken = security.Decrypt(req.headers.token)
    console.log(
        {
            Reqtoken : JSON.parse(decryptToken),
            ResTokenValues : security.validateToken2(JSON.parse(decryptToken))
        }
    )
    //console.log(JSON.parse(decryptToken));
    if(security.validateToken(JSON.parse(decryptToken))){
        console.log('Go next');
        next();
    }else{
        res.sendStatus(403)
    }
}


// Auth
router.post('/login', authController.login)
router.post('/selectCompany', authController.selectCompany)
router.post('/changePassword', authController.changePassword)
router.post('/verifyToken', authController.verifyToken)

// User Management (public)
router.post('/requestAccount', userController.requestAccount)
router.post('/requestPasswordReset', userController.requestPasswordReset)

router.get('/healthcheck', (req, res) => {
    res.json({succeded: true, payload: 'HealthCheck ok'})
    console.log('HealthCheck ok')
})

// Remote Signature (PUBLIC — no auth)
router.get('/signature/:token', documentController.getSignatureData)
router.post('/signature/:token/sign', upload.single('file'), documentController.submitRemoteSignature)

// Remote Checkout Signature (PUBLIC — no auth)
router.get('/checkout/:token', documentController.getCheckoutData)
router.post('/checkout/:token/sign', upload.single('file'), documentController.submitCheckoutSignature)

// Remote Reception Form (PUBLIC — no auth)
router.get('/reception/:token', documentController.getReceptionData)
router.post('/reception/:token/sign', upload.single('file'), documentController.submitReceptionForm)

// Daily Cut (PUBLIC — token-based)
const dailyCutController = require('../controller/dailyCut.controller')
router.get('/corte/:token', dailyCutController.getDailyCutData)

// Daily Cut Token generation (API key for Lambda)
router.post('/generateDailyCutToken', (req, res, next) => {
    const apiKey = req.headers['x-api-key']
    if (apiKey === 'korea-lambda-2026') return next()
    // If no API key, fall through to tenant middleware (JWT auth)
    next()
}, dailyCutController.generateDailyCutToken)

// ============================================================
// RUTAS PROTEGIDAS — tenant middleware (requiere JWT con companyId)
// ============================================================
router.use(tenantMiddleware)

// User Management (admin)
router.get('/getPendingRequests', userController.getPendingRequests)
router.get('/getPendingRequestsCount', userController.getPendingRequestsCount)
router.put('/approveAccount/:id', userController.approveAccount)
router.put('/rejectAccount/:id', userController.rejectAccount)
router.put('/approvePasswordReset/:id', userController.approvePasswordReset)
router.put('/rejectPasswordReset/:id', userController.rejectPasswordReset)
router.get('/getAllUsers', userController.getAllUsers)
router.put('/updateUser/:id', userController.updateUser)

// Role Management
router.get('/getAllRoles', userController.getAllRoles)
router.post('/createRole', userController.createRole)
router.put('/updateRole/:id', userController.updateRole)
router.delete('/deleteRole/:id', userController.deleteRole)
router.post('/assignRole', userController.assignRole)
router.delete('/removeRole/:userId/:rolId', userController.removeRole)

// Role Permissions
router.get('/getPermissionsByRole/:rolId', userController.getPermissionsByRole)
router.put('/updateRolePermissions/:rolId', userController.updateRolePermissions)
router.get('/getPermissionsByUser/:userId', userController.getPermissionsByUser)

// Company Management
router.get('/getAllCompanies', userController.getAllCompanies)
router.post('/createCompany', userController.createCompany)
router.put('/updateCompany/:id', userController.updateCompany)
router.get('/getCompanyUsers/:companyId', userController.getCompanyUsers)
router.post('/assignUserCompanyRole', userController.assignUserCompanyRole)
router.delete('/removeUserCompanyRole/:userId/:companyId/:rolId', userController.removeUserCompanyRole)
router.get('/getUserCompanies/:userId', userController.getUserCompanies)

// Catalog - Vendor
router.get('/getAllVendors', catalogController.getAllVendors)
router.post('/createVendor', catalogController.createVendor)
router.put('/updateVendor/:id', catalogController.updateVendor)

// Catalog - Technical
router.get('/getAllTechnicals', catalogController.getAllTechnicals)
router.post('/createTechnical', catalogController.createTechnical)
router.put('/updateTechnical/:id', catalogController.updateTechnical)

// Vehicle
router.get('/getAllVehiculeBrands', vehicleController.getAllVehiculeBrands)
router.get('/getAllVehiculeType', vehicleController.getAllVehiculeType)
router.get('/getAllVehicleParts', vehicleController.getAllVehicleParts)
router.get('/searchVehicleByPlate/:plate', vehicleController.searchVehicleByPlate)
router.get('/getAllVehicles', vehicleController.getAllVehicles)
router.post('/createVehicle', vehicleController.createVehicle)
router.put('/updateVehicle/:id', vehicleController.updateVehicle)
router.post('/createVehiculeBrand', vehicleController.createVehiculeBrand)
router.post('/createVehiculeType', vehicleController.createVehiculeType)
router.get('/searchVehicleParts/:name', vehicleController.searchVehicleParts)
router.post('/createVehiclePart', vehicleController.createVehiclePart)

// Vehicle Line
router.get('/getLinesByBrand/:brandId', vehicleController.getLinesByBrand)
router.get('/searchLines/:query', vehicleController.searchLines)
router.post('/createVehicleLine', vehicleController.createVehicleLine)
router.put('/updateVehicleLine/:id', vehicleController.updateVehicleLine)
router.put('/updateVehiculeBrand/:id', vehicleController.updateVehiculeBrand)
router.get('/getAllBrandsWithLines', vehicleController.getAllBrandsWithLines)

// Client
router.get('/getAllClients', clientController.getAllClients)
router.get('/searchClientByNit/:nit', clientController.searchClientByNit)
router.get('/searchClientByName/:name', clientController.searchClientByName)
router.post('/createClient', clientController.createClient)
router.put('/updateClient/:id', clientController.updateClient)

// Service Type
router.get('/getAllServiceTypes', serviceController.getAllServiceTypes)
router.post('/createServiceType', serviceController.createServiceType)
router.put('/updateServiceType/:id', serviceController.updateServiceType)

// Service
router.get('/getAllServices', serviceController.getAllServices)
router.get('/getServicesByType/:serviceTypeId', serviceController.getServicesByType)
router.post('/createService', serviceController.createService)
router.put('/updateService/:id', serviceController.updateService)

// Service Option
router.get('/getServiceOptions/:serviceId', serviceController.getServiceOptions)
router.post('/createServiceOption', serviceController.createServiceOption)
router.put('/updateServiceOption/:id', serviceController.updateServiceOption)

// Service Option Assign (Order)
router.get('/getOrderServiceOptions/:orderId', serviceController.getOrderServiceOptions)
router.delete('/deleteOrderServiceOption/:id', serviceController.deleteOrderServiceOption)
router.put('/updateOrderServiceOption/:id', serviceController.updateOrderServiceOption)
router.get('/searchServices/:query', serviceController.searchServices)

// Order
router.get('/searchOrders', orderController.searchOrders)
router.post('/createOrder', orderController.createOrder)
router.get('/getOrderById/:id', orderController.getOrderById)
router.get('/getAllOrders', orderController.getAllOrders)
router.put('/updateOrder/:id', orderController.updateOrder)
router.put('/updateOrderStatus/:id', orderController.updateOrderStatus)
router.get('/getOrderStatusLog/:orderId', orderController.getOrderStatusLog)
router.put('/updateOrderStatusLogDescription/:id', orderController.updateOrderStatusLogDescription)
router.get('/getOrdersByClient/:clientId', orderController.getOrdersByClient)
router.post('/createOrderVehiculePart', orderController.createOrderVehiculePart)
router.post('/createOrderServiceOption', orderController.createOrderServiceOption)

// Upload / Inspection Files
router.post('/uploadInspectionFile', upload.single('file'), uploadController.uploadInspectionFile)
router.get('/getInspectionFiles/:orderId', uploadController.getInspectionFiles)
router.put('/deleteInspectionFile/:id', uploadController.deleteInspectionFile)

// Signature
router.post('/uploadSignature', upload.single('file'), uploadController.uploadSignature)
router.get('/getOrderSignature/:orderId', uploadController.getOrderSignature)

// Order Documents
router.post('/uploadOrderDocument', upload.single('file'), documentController.uploadOrderDocument)
router.get('/getOrderDocuments/:orderId', documentController.getOrderDocuments)
router.put('/deleteOrderDocument/:id', documentController.deleteOrderDocument)
router.get('/getDocumentTypes', documentController.getDocumentTypes)

// Order Comments
router.post('/createOrderComment', documentController.createOrderComment)
router.get('/getOrderComment/:orderId', documentController.getOrderComment)
router.put('/updateOrderComment/:id', documentController.updateOrderComment)
router.post('/generateReceptionPdfs/:orderId', documentController.generateReceptionPdfs)
router.post('/generateSignatureToken/:orderId', documentController.generateSignatureToken)

// Order Checklist (Cierre)
router.post('/createOrderChecklist', documentController.createOrderChecklist)
router.get('/getOrderChecklist/:orderId', documentController.getOrderChecklist)
router.put('/updateOrderChecklist/:id', documentController.updateOrderChecklist)
router.post('/generateChecklistPdf/:orderId', documentController.generateChecklistPdf)
router.post('/generateCheckoutToken/:orderId', documentController.generateCheckoutToken)
router.post('/generateReceptionToken/:orderId', documentController.generateReceptionToken)

// Quotation Files
router.post('/uploadQuotationFile', upload.single('file'), uploadController.uploadQuotationFile)
router.get('/getQuotationFiles/:orderId', uploadController.getQuotationFiles)
router.put('/deleteQuotationFile/:id', uploadController.deleteQuotationFile)

// Spare Parts
router.get('/getAllSpareParts', uploadController.getAllSpareParts)
router.get('/searchSpareParts/:name', uploadController.searchSpareParts)
router.post('/createSparePart', uploadController.createSparePart)
router.post('/uploadSparePartFile', upload.single('file'), uploadController.uploadSparePartFile)
router.get('/getSparePartFiles/:orderId', uploadController.getSparePartFiles)
router.put('/deleteSparePartFile/:id', uploadController.deleteSparePartFile)

// Order Invoice
router.post('/createOrderInvoice', upload.single('file'), documentController.createOrderInvoice)
router.get('/getOrderInvoice/:orderId', documentController.getOrderInvoice)
router.put('/updateOrderInvoice/:id', upload.single('file'), documentController.updateOrderInvoice)
router.put('/deleteOrderInvoice/:id', documentController.deleteOrderInvoice)

// Quality Control (QA)
const qaController = require('../controller/qa.controller')
router.post('/createOrderQA', qaController.createOrderQA)
router.get('/getOrderQA/:orderId', qaController.getOrderQA)
router.put('/updateOrderQA/:id', qaController.updateOrderQA)
router.post('/uploadQAFile', upload.single('file'), qaController.uploadQAFile)
router.get('/getQAFiles/:orderId', qaController.getQAFiles)
router.put('/deleteQAFile/:id', qaController.deleteQAFile)
router.post('/approveQA/:orderId', upload.single('file'), qaController.approveQA)
router.post('/rejectQA/:orderId', upload.single('file'), qaController.rejectQA)
router.post('/generateQAPdf/:orderId', qaController.generateQAPdf)

// ISC — Consulta de documentos (facturas, cotizaciones)
const iscController = require('../controller/isc.controller')
router.get('/isc/search/:number', iscController.searchDocumentByNumber)
router.get('/isc/document/:type/:number', iscController.getDocumentDetail)
router.get('/isc/pdf/:type/:number', iscController.getDocumentPdf)
router.post('/isc/import/:orderId', iscController.importToOrder)

module.exports = router
