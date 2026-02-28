import express, {type Application} from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";

dotenv.config();

/*
* Import Routes
* (You will replace these with your real route files
*/
import authRoute from "./routes/auth.route.ts";
import customerRoute from "./routes/customer.route.ts";
import productRoute from "./routes/product.route.ts";
import orderRoute from "./routes/order.route.ts";
/*
* Initialize app
* */

const app: Application = express();
/**
 *  ======================
 *  Global middlewares
 *  ======================
 */

// Security headers
app.use(helmet());

// Enable CORS (Production Safe Configuration)
app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
}));

// Logging (Disable in production if needed)
if(process.env.NODE_ENV !== "production") {
    app.use(morgan("dev"));
}

// Parse JSON
app.use(express.json());
// Parse cookies
app.use(cookieParser());
// Parse urlencoded data
app.use(express.urlencoded({ extended: true }));

/**
 * ========================
 * API Routes
 * ========================
 */



app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({
        status: "OK",
        message: "API is running 🚀",
    });
});





app.use(
    (err: any, _req: Request, res: Response, _next: NextFunction) => {
        console.error("🔥 Global Error:", err);

        res.status(err.status || 500).json({
            success: false,
            message: err.message || "Internal Server Error",
        });
    }
);
/**
 * ===============================
 * Endpoints Declarations
 * ===============================
 */

app.use('/api/auth', authRoute);
app.use('/api/customers', customerRoute);
app.use('/api/products', productRoute);
app.use('/api/orders', orderRoute);


app.use((req: Request, res: Response) => {
    res.status(404).json({
        success: false,
        message: "Route Not Found",
    });
});

export default app;