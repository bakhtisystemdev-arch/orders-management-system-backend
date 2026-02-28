import crypto from "crypto";
import jwt from "jsonwebtoken";

const ACCESS_SECRET = process.env.ACCESS_JWT_SECRET!;
const ACCESS_EXPIRES_IN = "15m"; // production best practice
const REFRESH_TOKEN_BYTES = 64;
const REFRESH_EXPIRES_DAYS = 30
export const generateAccessToken = (user: {
    id: number;
    email: string;
}) => {
    return jwt.sign(
        {
            sub: user.id,
            email: user.email,
        },
        ACCESS_SECRET,
        {
            expiresIn: ACCESS_EXPIRES_IN,
        }
    );
}

export const generateRefreshToken = (user: {
    id: number;
    email: string;
})=>{
    const  refreshToken = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString("hex");
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_EXPIRES_DAYS);

    return {
        token: refreshToken,
        expiresAt,
    };
}


