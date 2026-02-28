import express from "express";
import {protect} from "../middleware/protect.ts";
import { getProducts, getProductById, createProduct, updateProduct, deleteProduct } from "../controllers/product.controller.ts"

const router = express.Router();
router.get('/', protect, getProducts);
router.get('/:id', protect, getProductById);
router.post('/', protect, createProduct);
router.put('/:id', protect, updateProduct);
router.delete('/:id', protect, deleteProduct);

export default router;