const multer = require('multer');
const path = require('path');
const fs = require('fs');

const targetDir = path.join(__dirname, '..', 'uploads', 'documents');
const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};
ensureDir(targetDir);

const documentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureDir(targetDir);
    cb(null, targetDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `user_${req.user.id}_${uniqueSuffix}${ext}`);
  }
});

// Broad allowed MIME types
const ALLOWED_MIME_TYPES = new Set([
  // PDFs
  'application/pdf',
  // Images
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
  'image/bmp',
  'image/svg+xml',
  // Word
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  // Excel
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  // PowerPoint
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Text & CSV
  'text/plain',
  'text/csv'
]);

// Common allowed extensions
const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.heic',
  '.heif',
  '.gif',
  '.bmp',
  '.svg',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.csv'
]);

const uploadDocument = multer({
  storage: documentStorage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB max
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();

    // Check MIME type or extension
    if (ALLOWED_MIME_TYPES.has(mime) || ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else if (mime === 'application/octet-stream' || !mime) {
      // Android / generic binary stream fallback check
      if (ALLOWED_EXTENSIONS.has(ext)) {
        cb(null, true);
      } else {
        cb(new Error(`The file extension "${ext}" is not supported. Please select a PDF, image, or document.`));
      }
    } else {
      cb(new Error(`The file type (${mime || ext}) is not supported. Please select a PDF, image, or document.`));
    }
  }
});

// Multer error-handling middleware wrapper returning clean JSON
const uploadDocumentMiddleware = (req, res, next) => {
  uploadDocument.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File size exceeds the 15 MB limit. Please select a smaller document.'
        });
      }
      return res.status(400).json({
        success: false,
        message: `Upload error: ${err.message}`
      });
    } else if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || 'File upload failed.'
      });
    }
    next();
  });
};

module.exports = { uploadDocument, uploadDocumentMiddleware };
