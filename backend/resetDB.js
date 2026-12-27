const dotenv = require("dotenv");
dotenv.config();

const { getEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const User = require("./models/User");
const Company = require("./models/Company");
const Job = require("./models/Job");
const Application = require("./models/Application");

const resetDatabase = async () => {
    const env = getEnv();
    if (env.NODE_ENV === "production") {
        throw new Error("Refusing to run resetDB.js in production environment.");
    }

    await connectDB(env.MONGO_URI);
    console.log("Connected to database. Starting fresh portal reset...");

    const [userResult, companyResult, jobResult, appResult] = await Promise.all([
        User.deleteMany({}),
        Company.deleteMany({}),
        Job.deleteMany({}),
        Application.deleteMany({}),
    ]);

    console.log("\nPortal Cleanup Summary:");
    console.log(`- Removed ${userResult.deletedCount} User profiles`);
    console.log(`- Removed ${companyResult.deletedCount} Companies`);
    console.log(`- Removed ${jobResult.deletedCount} Placement drives`);
    console.log(`- Removed ${appResult.deletedCount} Applications`);

    await disconnectDB();
    process.exit(0);
};

resetDatabase().catch(async (error) => {
    console.error("Database Reset Error:", error.message);
    await disconnectDB();
    process.exit(1);
});
