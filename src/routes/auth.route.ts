import express from "express";
import {login, logout, register, refresh, getProfile, updateProfile} from "../controllers/auth.controller.ts";
import  {protect} from "../middleware/protect.ts";

const router = express.Router();
router.post("/register", register);
router.post("/login", login);
router.post("/logout", protect, logout);
router.post("/refresh", refresh);
router.get("/me", protect, getProfile);
router.put("/me", protect, updateProfile);

export default router;