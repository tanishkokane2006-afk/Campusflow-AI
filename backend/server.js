const dotenv = require("dotenv");
dotenv.config();

const { getEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const createApp = require("./app");

const startServer = async () => {
    let env;
    try {
        env = getEnv();
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }

    try {
        await connectDB(env.MONGO_URI);
        console.log("MongoDB connected successfully");
    } catch (error) {
        console.error("Failed to connect to MongoDB. Exiting:", error.message);
        process.exit(1);
    }

    const app = createApp();
    const server = app.listen(env.PORT, () => {
        console.log(`CampusFlow AI API running on port ${env.PORT} (${env.NODE_ENV})`);
    });

    const shutdown = async (signal) => {
        console.log(`\nReceived ${signal}. Shutting down gracefully...`);
        server.close(async () => {
            await disconnectDB();
            process.exit(0);
        });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
};

startServer();
