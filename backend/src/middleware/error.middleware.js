
const errorHandler = (err, req, res, next) => {
    console.error(err);

    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.statusCode || err.status || 500;

    const errorCode =
        err.code ||
        (statusCode === 400
            ? "VALIDATION_ERROR"
            : statusCode === 401
                ? "UNAUTHORIZED"
                : statusCode === 403
                    ? "FORBIDDEN"
                    : statusCode === 404
                        ? "NOT_FOUND"
                        : statusCode === 409
                            ? "CONFLICT"
                            : "INTERNAL_SERVER_ERROR");

    return res.status(statusCode).json({
        success: false,
        error: {
            code: errorCode,
            message:
                statusCode >= 500
                    ? "Internal server error"
                    : err.message || "Request failed",
        },
    });
};

module.exports = errorHandler;
