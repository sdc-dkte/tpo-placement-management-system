
const cloudinary = require("../config/cloudinary.js");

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

module.exports = {
    uploadDocumentToCloudinary,
    deleteDocumentFromCloudinary,
};
