import type {Request, Response} from "express";
import  { db } from "../db/index.ts";
import  { admins, refreshTokens } from "../db/schema.ts";
import  { generateAccessToken, generateRefreshToken } from "../utils/tokenUtility.ts";
import { eq, and } from "drizzle-orm";
import bcrypt from "bcrypt";

/**
 * =================================
 * REGISTER CONTROLLER
 * =================================
 */
export const register = async (req: Request, res: Response) => {
    try {
        const { name, email, password, confirmPassword } = req.body;

        // ===============================
        // 1. Validate Input
        // ===============================
        if (!name || !email || !password || !confirmPassword) {
            return res.status(400).json({
                message: "All fields are required",
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                message: "Passwords don't match",
            });
        }

        // ===============================
        // 2. Check If User Exists
        // ===============================
        const [existingAdmin] = await db
            .select()
            .from(admins)
            .where(eq(admins.email, email))
            .limit(1);

        if (existingAdmin?.id) {
            return res.status(409).json({
                message: "User already exists",
            });
        }

        // ===============================
        // 3. Hash Password
        // ===============================
        const hashedPassword = await bcrypt.hash(password, 12);

        // ===============================
        // 4. Transaction (Atomic Operation 🚀)
        // ===============================

            const [newAdmin] = await db
                .insert(admins)
                .values({
                    name,
                    email,
                    password: hashedPassword,
                })
                .returning();

            const { token: refreshToken, expiresAt } = generateRefreshToken();

            await tx.insert(refreshTokens).values({
                userId: newAdmin.id,
                token: refreshToken,
                expiresAt,
            });

            const accessToken = generateAccessToken(newAdmin);

            return {
                newAdmin,
                accessToken,
                refreshToken,
            };

        // ===============================
        // 5. Return Response
        // ===============================
        return res.status(201).json({
            user: {
                id: result.newAdmin.id,
                name: result.newAdmin.name,
                email: result.newAdmin.email,
            },
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
        });

    } catch (error) {
        console.error("Register Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};

/**
 * =================================
 * LOGIN CONTROLLER
 * =================================
 */

export const login = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;

        // ==========================================
        // 1. Validate Input
        // ==========================================
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required",
            });
        }

        // ==========================================
        // 2. Find User
        // ==========================================
        const [admin] = await db
            .select()
            .from(admins)
            .where(eq(admins.email, email))
            .limit(1);

        if (!admin) {
            return res.status(401).json({
                message: "Invalid credentials",
            });
        }

        // ==========================================
        // 3. Check Password
        // ==========================================
        const isPasswordValid = await bcrypt.compare(
            password,
            admin.password
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Invalid credentials",
            });
        }

        // ==========================================
        // 4. Generate Tokens
        // ==========================================
        const accessToken = generateAccessToken(admin);

        const { token: newRefreshToken, expiresAt } = generateRefreshToken();

        // ==========================================
        // 5. Transaction — Rotate Refresh Tokens
        // ==========================================
            // 🔥 Delete old refresh tokens for this user (rotation)
            await db
                .delete(refreshTokens)
                .where(eq(refreshTokens.userId, admin.id));

            // 🔥 Insert new refresh token
            await db.insert(refreshTokens).values({
                userId: admin.id,
                token: newRefreshToken,
                expiresAt,
            });

        // ==========================================
        // 6. Return Response
        // ==========================================
        return res.status(200).json({
            user: {
                id: admin.id,
                name: admin.name,
                email: admin.email,
            },
            accessToken,
            refreshToken: newRefreshToken,
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
/**
 * =================================
 * LOGOUT CONTROLLER
 * =================================
 */


export const logout = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        const refreshToken = req.body.refreshToken;

        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized",
            });
        }

        // ==========================================
        // 1. Revoke Specific Refresh Token
        // ==========================================
        if (refreshToken) {
            await db
                .delete(refreshTokens)
                .where(eq(refreshTokens.token, refreshToken));
        }

        // ==========================================
        // 2. Optional — Delete All User Tokens
        // (Stronger security if user logs out everywhere)
        // ==========================================
        await db
            .delete(refreshTokens)
            .where(eq(refreshTokens.userId, userId));

        // ==========================================
        // 3. Clear Cookie (If Using Cookies)
        // ==========================================


        return res.status(200).json({
            message: "Logged out successfully",
        });

    } catch (error) {
        console.error("Logout Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};


/**
 * =================================
 * REFRESH CONTROLLER
 * =================================
 */
export const refresh = async (req: Request, res: Response) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(400).json({
                message: "Refresh token required",
            });
        }

        // ==========================================
        // 1. Find Refresh Token in DB
        // ==========================================
        const [storedToken] = await db
            .select()
            .from(refreshTokens)
            .where(eq(refreshTokens.token, refreshToken))
            .limit(1);

        if (!storedToken) {
            return res.status(401).json({
                message: "Invalid refresh token",
            });
        }

        // ==========================================
        // 2. Check Expiration + Revocation
        // ==========================================
        if (storedToken.revoked) {
            return res.status(401).json({
                message: "Refresh token revoked",
            });
        }

        if (storedToken.expiresAt < new Date()) {
            return res.status(401).json({
                message: "Refresh token expired",
            });
        }

        // ==========================================
        // 3. Get User
        // ==========================================
        const [user] = await db
            .select()
            .from(admins)
            .where(eq(admins.id, storedToken.userId))
            .limit(1);

        if (!user) {
            return res.status(401).json({
                message: "User not found",
            });
        }

        // ==========================================
        // 4. Rotate Token (Delete Old + Create New)
        // ==========================================
        const { token: newRefreshToken, expiresAt } =
            generateRefreshToken();

        await db.transaction(async (tx) => {
            // Delete old token
            await tx
                .delete(refreshTokens)
                .where(eq(refreshTokens.token, refreshToken));

            // Insert new token
            await tx.insert(refreshTokens).values({
                userId: user.id,
                token: newRefreshToken,
                expiresAt,
            });
        });

        // ==========================================
        // 5. Generate New Access Token
        // ==========================================
        const newAccessToken = generateAccessToken(user);

        return res.status(200).json({
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
        });

    } catch (error) {
        console.error("Refresh Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
/**
 * =================================
 * GET PROFILE CONTROLLER
 * =================================
 */

export const getProfile = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized",
            });
        }
        const [admin] = await db.select({
            id: admins.id,
            name: admins.name,
            email: admins.email,
            createdAt: admins.createdAt,
            updatedAt: admins.updatedAt,
        }).from(admins).where(eq(admins.id, userId)).limit(1);
        if (!admin) {
            return res.status(401).json({
                message: "Admin not found",
            });
        }
        return res.status(200).json({admin});
    } catch (error) {
        console.error("GetProfile Error:", error);
        return res.status(500).json({
            message: "Internal server error",
        })
    }
}
/**
 * =================================
 * UPDATE PROFILE CONTROLLER
 * =================================
 */

export const updateProfile = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;

        if (!userId) {
            return res.status(401).json({
                message: "Unauthorized",
            });
        }

        const { name, email } = req.body;

        if (!name && !email) {
            return res.status(400).json({
                message: "Nothing to update",
            });
        }

        // ==========================================
        // 1. Check If Email Already Exists
        // (Only if user tries to change email)
        // ==========================================
        if (email) {
            const [existingEmail] = await db
                .select()
                .from(admins)
                .where(and(eq(admins.email, email), eq(admins.id, userId)))
                .limit(1);

            if (existingEmail) {
                return res.status(409).json({
                    message: "Email already in use",
                });
            }
        }

        // ==========================================
        // 2. Update User
        // ==========================================
        const [updatedUser] = await db
            .update(admins)
            .set({
                ...(name && { name }),
                ...(email && { email }),
                updatedAt: new Date(),
            })
            .where(eq(admins.id, userId))
            .returning({
                id: admins.id,
                name: admins.name,
                email: admins.email,
                isSuperAdmin: admins.isSuperAdmin,
                isActive: admins.isActive,
                createdAt: admins.createdAt,
                updatedAt: admins.updatedAt,
            });

        return res.status(200).json({
            message: "Profile updated successfully",
            user: updatedUser,
        });

    } catch (error) {
        console.error("Update Profile Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};