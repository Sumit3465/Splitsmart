const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
    let token;

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith("Bearer ")
    ) {
        try {
            token = req.headers.authorization.split(" ")[1];

            const secret = process.env.JWT_SECRET;
            const decoded = jwt.verify(token, secret);

            req.user = await User.findById(decoded.id).select("-password");

            if (!req.user || req.user.guestGroup || (decoded.version ?? 0) !== req.user.sessionVersion) {
                return res.status(401).json({ message: "User not found with this token" });
            }

            return next();
        } catch (error) {
            console.error("Auth error:", error.message);
            return res.status(401).json({ message: "Not authorized, token invalid or expired" });
        }
    }

    if (!token) {
        return res.status(401).json({ message: "Not authorized, no token provided" });
    }
};

module.exports = { protect };
