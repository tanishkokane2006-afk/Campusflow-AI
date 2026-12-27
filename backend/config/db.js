const mongoose = require("mongoose");

const connectDB = async (mongoUri) => {
    if (!mongoUri) {
        throw new Error("MONGO_URI is required to connect to MongoDB");
    }

    await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 10000,
    });

    return mongoose.connection;
};

const disconnectDB = async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
};

const getDBStatus = () => {
    const states = {
        0: "disconnected",
        1: "connected",
        2: "connecting",
        3: "disconnecting",
    };
    return states[mongoose.connection.readyState] || "unknown";
};

module.exports = {
    connectDB,
    disconnectDB,
    getDBStatus,
};
