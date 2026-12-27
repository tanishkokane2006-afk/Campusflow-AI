const fs = require("fs");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { resetEnvCache } = require("../config/env");

let mongoServer;

const DEFAULT_WINDOWS_MONGOD = "C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe";

const resolveSystemBinary = () => {
    if (process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(process.env.MONGOMS_SYSTEM_BINARY)) {
        return process.env.MONGOMS_SYSTEM_BINARY;
    }
    if (process.platform === "win32" && fs.existsSync(DEFAULT_WINDOWS_MONGOD)) {
        return DEFAULT_WINDOWS_MONGOD;
    }
    return undefined;
};

const setupTestEnv = () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "test_secret_key_for_campusflow_123456";
    process.env.CORS_ORIGINS = "http://localhost:5173";
    process.env.MONGO_URI = "mongodb://127.0.0.1:27017/placeholder_overridden";
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.RESEND_API_KEY;
    delete process.env.SEED_ADMIN_EMAIL;
    delete process.env.SEED_ADMIN_PASSWORD;
    delete process.env.SEED_DEMO_STUDENTS;
    delete process.env.DEMO_STUDENT_PASSWORD;
    resetEnvCache();
};

const connectTestDB = async () => {
    setupTestEnv();

    if (process.env.TEST_MONGO_URI) {
        process.env.MONGO_URI = process.env.TEST_MONGO_URI;
        resetEnvCache();
        await mongoose.connect(process.env.TEST_MONGO_URI, {
            runtimeAdapters: { os: require("os") },
        });
        return;
    }

    const systemBinary = resolveSystemBinary();
    mongoServer = await MongoMemoryServer.create({
        binary: systemBinary ? { systemBinary } : undefined,
        instance: {
            launchTimeout: 45000,
        },
    });
    const uri = mongoServer.getUri();
    process.env.MONGO_URI = uri;
    resetEnvCache();
    await mongoose.connect(uri, {
        runtimeAdapters: { os: require("os") },
    });
};

const clearTestDB = async () => {
    if (mongoose.connection.readyState !== 1) return;
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
        await collections[key].deleteMany({});
    }
};

const closeTestDB = async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
    if (mongoServer) {
        await mongoServer.stop();
    }
};

module.exports = {
    setupTestEnv,
    connectTestDB,
    clearTestDB,
    closeTestDB,
};
