const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getMemories,
  createMemory,
  updateMemory,
  toggleFavorite,
  deleteMemory
} = require('../controllers/memoryController');

router.use(protect);
router.get('/', getMemories);
router.post('/', createMemory);
router.put('/:id', updateMemory);
router.patch('/:id/favorite', toggleFavorite);
router.delete('/:id', deleteMemory);

module.exports = router;