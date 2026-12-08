
const express = require("express");
const cors = require("cors");

// Middleware
const notFound = require("./middleware/notFound.middleware");
const errorHandler = require("./middleware/error.middleware");

// API Routes
const apiRoutes = require("./routes");

const app = express();

// 1. Core Middleware
app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        credentials: true,
    })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// 2. Root Endpoint
app.get("/", (req, res) => {
    return res.status(200).json({
        success: true,
        message: "TPO Placement Management API",
        version: "v1",
    });
});

// 3. API Routes
app.use("/api/v1", apiRoutes);

// 4. Not Found Middleware
app.use(notFound);

// 5. Global Error Handler
app.use(errorHandler);

module.exports = app;
