const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { uploadDocumentMiddleware } = require('../middleware/uploadMiddleware');
const {
  getDocuments,
  uploadDocument: saveDoc,
  downloadDocument,
  deleteDocument
} = require('../controllers/documentController');

router.use(protect);
router.get('/', getDocuments);
router.post('/', uploadDocumentMiddleware, saveDoc);
router.get('/:id/download', downloadDocument);
router.delete('/:id', deleteDocument);

module.exports = router;
