const prisma = require("../prismaClient");
const { createAuditLog } = require("../services/auditLog.service");
const fs = require("fs/promises");

const {
    isRealPathInsideUploadDirectory,
    removeStagedDocumentFile,
    recoverStagedDocumentFiles,
    restoreStagedDocumentFile,
    resolveDocumentPath,
    stageDocumentFileForDeletion,
    withDocumentFileOperation,
} = require("../utils/documentFiles");

const {
    uploadDocumentToCloudinary,
    deleteDocumentFromCloudinary,
    generateDocumentDownloadUrl,
} = require("../services/cloudinary.service");

const SUPPORTED_DOCUMENT_TYPES = new Set([
    "RESUME",
    "TRANSCRIPT",
    "CERTIFICATE",
    "OTHER",
]);

const parseDocumentId = (value) => {
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return null;
    }

    const documentId = Number(value);

    return Number.isSafeInteger(documentId) && documentId > 0
        ? documentId
        : null;
};

const getDocumentFilePath = (document) => {
    const filePath = resolveDocumentPath(document.fileUrl);

    if (!filePath) {
        console.error(`Invalid upload path for document ${document.id}.`);
    }

    return filePath;
};

const getMyDocument = async (req, res) => {
    try {
        const student = await prisma.student.findUnique({
            where: {
                userId: req.user.id,
            },
        });

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student profile not found.",
            });
        }

        const documents = await prisma.studentDocument.findMany({
            where: {
                studentId: student.id,
            },
            orderBy: {
                uploadedAt: "desc",
            },
        });

        return res.status(200).json({
            success: true,
            documents,
        });
    } catch (error) {
        console.error("Error fetching student documents:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch documents.",
        });
    }
};

const getStudentDocuments = async (req, res) => {
    try {
        const studentId = parseDocumentId(req.params.studentId);

        if (!studentId) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID.",
            });
        }

        const student = await prisma.student.findUnique({
            where: {
                id: studentId,
            },
            select: {
                id: true,
            },
        });

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found.",
            });
        }

        const documents = await prisma.studentDocument.findMany({
            where: {
                studentId,
            },
            orderBy: {
                uploadedAt: "desc",
            },
        });

        return res.status(200).json({
            success: true,
            documents,
        });
    } catch (error) {
        console.error("Error fetching student documents for TPO:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch student documents.",
        });
    }
};

const uploadDocument = async (req, res) => {
    let cloudinaryUpload = null;

    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload a document.",
            });
        }

        const documentType = String(req.body.documentType || "")
            .trim()
            .toUpperCase();

        if (!SUPPORTED_DOCUMENT_TYPES.has(documentType)) {
            return res.status(400).json({
                success: false,
                message:
                    "Document type must be RESUME, TRANSCRIPT, CERTIFICATE or OTHER.",
            });
        }

        const student = await prisma.student.findUnique({
            where: {
                userId: req.user.id,
            },
        });

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student profile not found.",
            });
        }

        // Upload document to Cloudinary.
        cloudinaryUpload = await uploadDocumentToCloudinary(req.file);

        // Save document metadata and audit log atomically.
        const document = await prisma.$transaction(async (tx) => {
            const createdDocument = await tx.studentDocument.create({
                data: {
                    studentId: student.id,
                    uploadedByUserId: req.user.id,
                    documentType,
                    fileName: req.file.originalname,
                    fileUrl: null,
                    storageProvider: "CLOUDINARY",
                    cloudinaryPublicId: cloudinaryUpload.publicId,
                    cloudinaryAssetId: cloudinaryUpload.assetId,
                    cloudinaryResourceType: cloudinaryUpload.resourceType,
                    cloudinaryDeliveryType: cloudinaryUpload.deliveryType,
                    fileFormat: cloudinaryUpload.format || null,
                },
            });

            await createAuditLog({
                userId: req.user.id,
                action: "CREATE",
                entity: "StudentDocument",
                entityId: createdDocument.id,
                description: `Uploaded ${documentType} document`,
                newData: {
                    studentId: student.id,
                    documentType,
                    fileName: req.file.originalname,
                    storageProvider: "CLOUDINARY",
                },
                ipAddress: req.ip,
            }, tx);

            return createdDocument;
        });
        return res.status(201).json({
            success: true,
            message: "Document uploaded successfully.",
            document,
        });
    } catch (error) {
        console.error("Error uploading document:", error);

        // Remove Cloudinary asset if database creation failed.
        if (cloudinaryUpload?.publicId) {
            try {
                await deleteDocumentFromCloudinary(
                    cloudinaryUpload.publicId
                );
            } catch (cleanupError) {
                console.error(
                    "Failed to clean up Cloudinary document:",
                    cleanupError
                );
            }
        }

        return res.status(500).json({
            success: false,
            message: "Failed to upload document.",
        });
    }
};

const deleteDocument = async (req, res) => {
    return withDocumentFileOperation(async () => {
        try {
            const student = await prisma.student.findUnique({
                where: {
                    userId: req.user.id,
                },
            });

            if (!student) {
                return res.status(404).json({
                    success: false,
                    message: "Student profile not found.",
                });
            }

            const documentId = parseDocumentId(req.params.id);

            if (!documentId) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid document ID.",
                });
            }

            const document = await prisma.studentDocument.findFirst({
                where: {
                    id: documentId,
                    studentId: student.id,
                },
            });

            if (!document) {
                return res.status(404).json({
                    success: false,
                    message: "Document not found.",
                });
            }

            // Handle Cloudinary documents separately.
            if (document.storageProvider === "CLOUDINARY") {
                if (!document.cloudinaryPublicId) {
                    return res.status(500).json({
                        success: false,
                        message: "Cloudinary document metadata is missing.",
                    });
                }

                const cloudinaryResult =
                    await deleteDocumentFromCloudinary(
                        document.cloudinaryPublicId
                    );

                // "not found" means the asset is already absent.
                if (
                    !["ok", "not found"].includes(
                        cloudinaryResult?.result
                    )
                ) {
                    throw new Error(
                        "Cloudinary document deletion was unsuccessful."
                    );
                }

                await prisma.$transaction(async (tx) => {
                    await tx.studentDocument.delete({
                        where: { id: document.id },
                    });

                    await createAuditLog({
                        userId: req.user.id,
                        action: "DELETE",
                        entity: "StudentDocument",
                        entityId: document.id,
                        description: `Deleted ${document.documentType} document`,
                        oldData: {
                            studentId: document.studentId,
                            documentType: document.documentType,
                            fileName: document.fileName,
                            storageProvider: document.storageProvider,
                        },
                        ipAddress: req.ip,
                    }, tx);
                });

                return res.status(200).json({
                    success: true,
                    message: "Document deleted successfully.",
                });
            }

            // Handle LOCAL documents.
            const filePath = getDocumentFilePath(document);

            if (!filePath) {
                return res.status(500).json({
                    success: false,
                    message: "Document file path is invalid on server.",
                });
            }

            await recoverStagedDocumentFiles(prisma);

            const stagedFile = await stageDocumentFileForDeletion(
                filePath,
                document.id
            );

            try {
                await prisma.$transaction(async (tx) => {
                    await tx.studentDocument.delete({
                        where: {
                            id: document.id,
                        },
                    });

                    await createAuditLog({
                        userId: req.user.id,
                        action: "DELETE",
                        entity: "StudentDocument",
                        entityId: document.id,
                        description: `Deleted ${document.documentType} document`,
                        oldData: {
                            studentId: document.studentId,
                            documentType: document.documentType,
                            fileName: document.fileName,
                            storageProvider: document.storageProvider,
                        },
                        ipAddress: req.ip,
                    }, tx);
                });
            } catch (error) {
                let currentDocument;

                try {
                    currentDocument =
                        await prisma.studentDocument.findUnique({
                            where: {
                                id: document.id,
                            },
                        });
                } catch (verificationError) {
                    console.error(
                        `Could not verify document ${document.id} after deletion failed. Staged file was preserved at ${stagedFile?.stagedPath}:`,
                        verificationError
                    );

                    return res.status(500).json({
                        success: false,
                        message:
                            "Document deletion could not be verified. File recovery is pending.",
                    });
                }

                if (!currentDocument) {
                    await removeStagedDocumentFile(stagedFile);
                    throw error;
                }

                try {
                    await restoreStagedDocumentFile(stagedFile);
                } catch (restoreError) {
                    console.error(
                        `Failed to restore document file after database deletion failed. Recovery file: ${stagedFile?.stagedPath}`,
                        restoreError
                    );

                    return res.status(500).json({
                        success: false,
                        message:
                            "Failed to delete document. File restoration is pending recovery.",
                    });
                }

                throw error;
            }

            let remainingDocument;

            try {
                remainingDocument =
                    await prisma.studentDocument.findUnique({
                        where: {
                            id: document.id,
                        },
                    });
            } catch (verificationError) {
                console.error(
                    `Could not verify document ${document.id} after deletion. Staged file was preserved at ${stagedFile?.stagedPath}:`,
                    verificationError
                );

                return res.status(500).json({
                    success: false,
                    message:
                        "Document deletion could not be verified. File cleanup is pending recovery.",
                });
            }

            if (remainingDocument) {
                try {
                    await restoreStagedDocumentFile(stagedFile);
                } catch (restoreError) {
                    console.error(
                        `Document ${document.id} still exists but its staged file could not be restored. Recovery file: ${stagedFile?.stagedPath}`,
                        restoreError
                    );
                }

                return res.status(500).json({
                    success: false,
                    message:
                        "Document record still exists. File was preserved for recovery.",
                });
            }

            const fileCleanupComplete =
                await removeStagedDocumentFile(stagedFile);

            return res.status(200).json({
                success: true,
                message: fileCleanupComplete
                    ? "Document deleted successfully."
                    : "Document deleted successfully. File cleanup is pending and will be retried.",
            });
        } catch (error) {
            console.error("Error deleting document:", error);

            return res.status(500).json({
                success: false,
                message: "Failed to delete document.",
            });
        }
    });
};

const downloadDocument = async (req, res) => {
    try {
        const documentId = parseDocumentId(req.params.id);

        if (!documentId) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID.",
            });
        }

        const document = await prisma.studentDocument.findUnique({
            where: {
                id: documentId,
            },
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found.",
            });
        }

        // TPO can access any student document.
        if (req.user.role !== "TPO") {
            const student = await prisma.student.findUnique({
                where: {
                    userId: req.user.id,
                },
            });

            if (!student) {
                return res.status(404).json({
                    success: false,
                    message: "Student profile not found.",
                });
            }

            // Students can access only their own documents.
            if (document.studentId !== student.id) {
                return res.status(403).json({
                    success: false,
                    message:
                        "You are not authorized to access this document.",
                });
            }
        }

        // Handle Cloudinary documents only after authorization.
        if (document.storageProvider === "CLOUDINARY") {
            if (
                !document.cloudinaryPublicId ||
                document.cloudinaryResourceType !== "raw" ||
                document.cloudinaryDeliveryType !== "authenticated"
            ) {
                return res.status(500).json({
                    success: false,
                    message: "Cloudinary document metadata is invalid.",
                });
            }

            const downloadUrl = generateDocumentDownloadUrl(
                document.cloudinaryPublicId,
                document.fileName
            );

            return res.status(200).json({
                success: true,
                downloadUrl,
                expiresIn: 60,
            });
        }

        // Handle LOCAL documents.
        const filePath = getDocumentFilePath(document);

        if (!filePath) {
            return res.status(500).json({
                success: false,
                message: "Document file path is invalid on server.",
            });
        }

        let actualPath;

        try {
            actualPath = await fs.realpath(filePath);
        } catch (error) {
            if (error.code !== "ENOENT") {
                throw error;
            }

            return res.status(404).json({
                success: false,
                message: "Document file not found on server.",
            });
        }

        if (!(await isRealPathInsideUploadDirectory(actualPath))) {
            return res.status(500).json({
                success: false,
                message: "Document file path is invalid on server.",
            });
        }

        return res.download(
            actualPath,
            document.fileName,
            (error) => {
                if (error) {
                    console.error("Error downloading document:", error);

                    if (!res.headersSent) {
                        res.status(500).json({
                            success: false,
                            message: "Failed to download document.",
                        });
                    }
                }
            }
        );
    } catch (error) {
        console.error("Error downloading document:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to download document.",
        });
    }
};

const getAllDocumentsForTPO = async (req, res) => {
    try {
        const page =
            req.query.page === undefined
                ? 1
                : parseDocumentId(req.query.page);

        const limit =
            req.query.limit === undefined
                ? 20
                : parseDocumentId(req.query.limit);

        const skip =
            page && limit ? (page - 1) * limit : null;

        if (
            !page ||
            !limit ||
            limit > 100 ||
            !Number.isSafeInteger(skip)
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Page must be positive and limit must be between 1 and 100.",
            });
        }

        const documents = await prisma.studentDocument.findMany({
            skip,
            take: limit,
            orderBy: {
                uploadedAt: "desc",
            },
            include: {
                student: {
                    select: {
                        id: true,
                        PRN: true,
                        graduationYear: true,
                        department: {
                            select: {
                                id: true,
                                name: true,
                                code: true,
                            },
                        },
                        user: {
                            select: {
                                id: true,
                                name: true,
                                email: true,
                            },
                        },
                    },
                },
            },
        });

        const total = await prisma.studentDocument.count();

        return res.status(200).json({
            success: true,
            documents,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error("Error fetching TPO documents:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch student documents.",
        });
    }
};

module.exports = {
    getMyDocument,
    getStudentDocuments,
    uploadDocument,
    deleteDocument,
    downloadDocument,
    getAllDocumentsForTPO,
};
