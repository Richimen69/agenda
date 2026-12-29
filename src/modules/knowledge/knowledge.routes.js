import { Router } from 'express';
import { getUploadUrl, createDocument, getDocuments, getCategories, getSidebarMenu, createCategory, updateCategory, deleteCategory, getCategoryById, deleteDocument, searchKnowledge, createVehicle, deleteVehicle, getVehiclesByCategory, updateVehicle, getVehicles, updateDocument, createVehicleVersion, updateVehicleVersion, deleteVehicleVersion, createVehicleColor, updateVehicleColor, deleteVehicleColor } from './knowledge.controller.js';
import { verifyToken } from '../../shared/auth/auth.middleware.js';

const router = Router();

router.get('/sidebar-menu', getSidebarMenu);
router.get('/categories', getCategories);
router.get('/categories/:id', getCategoryById);
router.get('/documents', getDocuments);
router.get('/search', searchKnowledge);
router.post('/upload-url', verifyToken, getUploadUrl);
router.post('/documents', verifyToken, createDocument);
router.delete('/documents/:id', verifyToken, deleteDocument);
router.post('/categories', verifyToken, createCategory);
router.put('/categories/:id', verifyToken, updateCategory);
router.delete('/categories/:id', verifyToken, deleteCategory);
router.post('/vehicles', verifyToken, createVehicle);
router.delete('/vehicles/:id', verifyToken, deleteVehicle);
router.get('/vehicles/category', getVehiclesByCategory);
router.put('/vehicles/:id', verifyToken, updateVehicle);
router.get('/vehicles', getVehicles);
router.put('/documents/:id', verifyToken, updateDocument);

// Versiones de vehículo
router.post('/vehicles/:id/versions', verifyToken, createVehicleVersion);
router.put('/vehicle-versions/:id', verifyToken, updateVehicleVersion);
router.delete('/vehicle-versions/:id', verifyToken, deleteVehicleVersion);

// Colores de una versión
router.post('/vehicle-versions/:id/colors', verifyToken, createVehicleColor);
router.put('/vehicle-colors/:id', verifyToken, updateVehicleColor);
router.delete('/vehicle-colors/:id', verifyToken, deleteVehicleColor);

export default router;