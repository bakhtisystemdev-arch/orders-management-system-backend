import express from "express";
import { protect } from "../middleware/protect.ts";
import { getCustomers, getCustomerById, createCustomer, updateCustomer, deleteCustomer} from "../controllers/customer.controller.ts";

const router = express.Router();
router.get("/", protect, getCustomers);
router.get('/:id', protect, getCustomerById);
router.post("/", protect, createCustomer);
router.put("/:id", protect, updateCustomer);
router.delete('/:id', protect, deleteCustomer);



export default router;