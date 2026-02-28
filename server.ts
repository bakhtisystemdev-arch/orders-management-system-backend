import dotenv from "dotenv";
import app from "./src/app.ts";
import {db} from "./src/db/index.ts";

dotenv.config();

const port = process.env.PORT || 5000;
if (!process.env.DATABASE_URL) {
    console.error("❌ DATABASE_URL is missing in environment variables.");
    process.exit(1);
}

async function testDatabaseConnection() {
    try {
        await db.execute("SELECT 1");
        console.log("Database Connected");
    }catch (error) {
        console.error("Database connection failed:", error);
        process.exit(1);
    }
}


async function startServer() {
    await testDatabaseConnection();
    app.listen(port, () => {
        console.log(`🚀 Server running on port ${port}`);
        console.log(`🔗 http://localhost:${port}`);
    });
}

startServer();