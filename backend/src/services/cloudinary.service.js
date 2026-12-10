
const cloudinary = require("../config/cloudinary.js");

const path = require("path");

const uploadDocumentToCloudinary = (file) => {
    return new Promise((resolve, reject) => {
        if (
            !file ||
            !Buffer.isBuffer(file.buffer) ||
            !file.originalname
        ) {
            return reject(new Error("A valid uploaded file is required."));
        }

        const uploadStream = cloudinary.uploader.upload_stream(
            {
                resource_type: "raw",
                type: "authenticated",
                folder: "tpo-placement/documents",
                use_filename: false,
                filename_override: file.originalname,
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                if (!result) {
                    return reject(
                        new Error("Cloudinary did not return an upload result.")
                    );
                }

                resolve({
                    publicId: result.public_id,
                    assetId: result.asset_id,
                    resourceType: result.resource_type,
                    deliveryType: result.type,
                    format: result.format,
                });
            }
        );

        uploadStream.on("error", reject);
        uploadStream.end(file.buffer);
    });
};

const deleteDocumentFromCloudinary = async (publicId) => {
    if (!publicId) {
        throw new Error("Cloudinary public ID is required.");
    }

    return cloudinary.uploader.destroy(publicId, {
        resource_type: "raw",
        type: "authenticated",
    });
};


const generateDocumentDownloadUrl = (publicId, fileName) => {
    if (!publicId || !fileName) {
        throw new Error("Document download metadata is missing.");
    }

    const extension = path.extname(fileName).slice(1).toLowerCase();


    if (!["pdf", "jpg", "jpeg", "png"].includes(extension)) {
        throw new Error("Unsupported document format.");
    }

    const expiresAt = Math.floor(Date.now() / 1000) + 60;

    return cloudinary.utils.private_download_url(
        publicId,
        extension,
        {
            resource_type: "raw",
            type: "authenticated",
            attachment: true,
            expires_at: expiresAt,
        }
    );
};


module.exports = {
    uploadDocumentToCloudinary,
    deleteDocumentFromCloudinary,
    generateDocumentDownloadUrl,
};
