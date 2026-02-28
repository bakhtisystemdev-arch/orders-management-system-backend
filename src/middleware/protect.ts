

import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { db } from "../db/index.ts";
import type { admins } from "../db/schema.ts";
import { eq } from "drizzle-orm";

interface JwtPayload {
    sub: string;
    email: string;
    role?: string;
}

export const protect = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        // ==========================================
        // 1. Get Token From Header
        // ==========================================
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Unauthorized - No token provided",
            });
        }

        const token = authHeader.split(" ")[1];

        // ==========================================
        // 2. Verify Token
        // ==========================================
        const decoded = jwt.verify(
            token,
            process.env.ACCESS_JWT_SECRET!
        ) as JwtPayload;

        // ==========================================
        // 3. Check User Exists In DB
        // (Prevents access if account deleted)
        // ==========================================
        const [user] = await db
            .select()
            .from(admins)
            .where(eq(admins.id, decoded.sub))
            .limit(1);

        if (!user) {
            return res.status(401).json({
                message: "User no longer exists",
            });
        }

        // ==========================================
        // 4. Attach User To Request
        // ==========================================
        (req as any).user = {
            id: user.id,
            email: user.email,
            role: user.isSuperAdmin ? "admin" : "user",
        };

        next();
    } catch (error) {
        console.error("Auth Error:", error);

        return res.status(401).json({
            message: "Invalid or expired token",
        });
    }
};