const multer = require("multer");
const path = require("path");

const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"]);

const FILE_SIGNATURES = {
    ".pdf": Buffer.from("%PDF-"),
    ".jpg": Buffer.from([0xff, 0xd8, 0xff]),
    ".jpeg": Buffer.from([0xff, 0xd8, 0xff]),
    ".png": Buffer.from([
        0x89, 0x50, 0x4e, 0x47,
        0x0d, 0x0a, 0x1a, 0x0a,
    ]),
};

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 5 * 1024 * 1024,
    },

    fileFilter: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (!ALLOWED_EXTENSIONS.has(extension)) {
            const error = new Error(
                "Only PDF, JPG, JPEG and PNG files are allowed."
            );
            error.code = "UNSUPPORTED_FILE_TYPE";
            error.statusCode = 400;

            return callback(error);
        }

        callback(null, true);
    },
});

const matchesFileSignature = (file) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const signature = FILE_SIGNATURES[extension];

    if (!file.buffer || !signature) {
        return false;
    }

    if (file.buffer.length < signature.length) {
        return false;
    }

    return file.buffer
        .subarray(0, signature.length)
        .equals(signature);
};

const handleDocumentUpload = (req, res, next) => {
    upload.single("file")(req, res, (error) => {
        if (error) {
            if (error instanceof multer.MulterError) {
                const tooLarge = error.code === "LIMIT_FILE_SIZE";

                return res.status(tooLarge ? 413 : 400).json({
                    success: false,
                    message: tooLarge
                        ? "Document file is too large. Maximum size is 5 MB."
                        : error.message,
                });
            }

            if (error.statusCode === 400) {
                return res.status(400).json({
                    success: false,
                    message: error.message,
                });
            }

            return next(error);
        }

        if (!req.file) {
            return next();
        }

        if (!matchesFileSignature(req.file)) {
            return res.status(400).json({
                success: false,
                message: "File content does not match its extension.",
            });
        }

        return next();
    });
};

module.exports = handleDocumentUpload;
