const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  importProductsCSV,
} = require('../controllers/productController');
const { protect, authorize } = require('../middleware/authMiddleware');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.use(protect);

router.post('/import', authorize('owner', 'manager'), upload.single('file'), importProductsCSV);
router.route('/').get(getProducts).post(authorize('owner', 'manager'), createProduct);
router
  .route('/:id')
  .get(getProductById)
  .put(authorize('owner', 'manager'), updateProduct)
  .delete(authorize('owner', 'manager'), deleteProduct);

module.exports = router;
