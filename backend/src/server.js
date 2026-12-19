
require("dotenv").config();

const app = require("./app");
const prisma = require("./prismaClient");

const {
  recoverStagedDocumentFiles,
  withDocumentFileOperation,
} = require("./utils/documentFiles");

const { listenAfterRecovery } = require("./utils/serverStartup");

const PORT = process.env.PORT || 5001;
const HOST = process.env.HOST || "0.0.0.0";

let server;
let documentRecoveryInterval;

const recoverDocumentFiles = () =>
  withDocumentFileOperation(() =>
    recoverStagedDocumentFiles(prisma)
  ).catch((error) => {
    console.error(
      "Document file recovery failed; staged files were preserved:",
      error
    );
  });

const startServer = async () => {
  server = await listenAfterRecovery(
    () =>
      withDocumentFileOperation(() =>
        recoverStagedDocumentFiles(prisma)
      ),
    () =>
      app.listen(PORT, HOST, () => {
        console.log(`🚀 TPO API running at http://localhost:${PORT}`);
        console.log(
          `🩺 Health check: http://localhost:${PORT}/api/v1/health`
        );
      })
  );

  documentRecoveryInterval = setInterval(
    recoverDocumentFiles,
    60_000
  );

  documentRecoveryInterval.unref();
};

startServer().catch(async (error) => {
  console.error(
    "Initial document file recovery failed; server was not started:",
    error
  );

  process.exitCode = 1;

  try {
    await prisma.$disconnect();
  } catch (disconnectError) {
    console.error(
      "Failed to disconnect Prisma after startup failure:",
      disconnectError
    );
  }
});

// Graceful Shutdown
const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down server...`);

  if (documentRecoveryInterval) {
    clearInterval(documentRecoveryInterval);
  }

  const disconnect = async () => {
    try {
      await prisma.$disconnect();
      console.log("Database disconnected.");
      process.exit(0);
    } catch (error) {
      console.error("Shutdown error:", error);
      process.exit(1);
    }
  };

  if (server) {
    server.close(disconnect);
  } else {
    await disconnect();
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

module.exports = app;
