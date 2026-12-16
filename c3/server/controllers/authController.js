const jwt = require("jsonwebtoken");
const User = require("../models/User");
if (!process.env.JWT_SECRET) throw new Error("Set JWT_SECRET in your server .env");

// Helper to generate JWT token
const generateToken = (id, version) => {
    const secret = process.env.JWT_SECRET;
    return jwt.sign({ id, version }, secret, {
        expiresIn: "30d"
    });
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: "Please provide name, email, and password" });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters long" });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check for existing user
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(409).json({ message: "User with this email already exists" });
        }

        // Create new user
        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password
        });

        if (user) {
            return res.status(201).json({
                _id: user._id,
                name: user.name,
                email: user.email,
                createdAt: user.createdAt,
                token: generateToken(user._id, user.sessionVersion)
            });
        } else {
            return res.status(400).json({ message: "Invalid user data" });
        }
    } catch (error) {
        console.error("Register error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Please provide email and password" });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Find user by email
        const user = await User.findOne({
            email: normalizedEmail,
            guestGroup: null
        });

        if (user && (await user.matchPassword(password))) {
            return res.json({
                _id: user._id,
                name: user.name,
                email: user.email,
                createdAt: user.createdAt,
                token: generateToken(user._id, user.sessionVersion)
            });
        } else {
            return res.status(401).json({ message: "Invalid email or password" });
        }
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
    try {
        if (!req.user) {
            return res.status(404).json({ message: "User not found" });
        }
        return res.json(req.user);
    } catch (error) {
        console.error("GetMe error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc    Search users by email or name (for adding to groups)
// @route   GET /api/auth/search?query=...
// @access  Private
// Search registered users by name or email
// GET /api/auth/search?query=rahul
// Access: Private

const searchUsers = async (req, res) => {
    try {
        const query = req.query.query;

        if (
            typeof query !== "string" ||
            query.trim().length < 2 ||
            query.length > 100
        ) {
            return res.json([]);
        }

        // Escape special characters
        const safeQuery = query
            .trim()
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        // Case-insensitive search
        const regex = new RegExp(safeQuery, "i");

        const users = await User.find({
            guestGroup: null,

            // Exclude currently logged-in user
            _id: { $ne: req.user._id },

            // Search by name or email
            $or: [
                { name: regex },
                { email: regex }
            ]
        })
            .select("_id name email")
            .limit(10);

        return res.status(200).json(users);

    } catch (error) {
        console.error("Search users error:", error);

        return res.status(500).json({
            message: "Unable to search users"
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    getMe,
    searchUsers
};

// Only allow edits to the authenticated user's display name.
module.exports.updateProfile = async (req, res) => {
    const name = req.body?.name;
    if (typeof name !== "string" || !name.trim() || name.trim().length > 60) {
        return res.status(400).json({message: "Enter a name between 1 and 60 characters."});
    }
    const profile = await User.findByIdAndUpdate(req.user._id,
        { $set: {name: name.trim()} }, {new: true, runValidators: true})
        .select("name email createdAt");
    if (!profile) return res.status(404).json({message: "Account unavailable."});
    return res.json(profile);
};

module.exports.changePassword = async (req, res) => {
    const {currentPassword, newPassword} = req.body || {};
    if (typeof currentPassword !== "string" || typeof newPassword !== "string" ||
        newPassword.trim().length < 8 || Buffer.byteLength(newPassword) > 72) {
        return res.status(400).json({message: "Use at least 8 characters and at most 72 bytes."});
    }
    const user = await User.findById(req.user._id);
    if (!user || user.sessionVersion !== req.user.sessionVersion || !await user.matchPassword(currentPassword)) {
        return res.status(400).json({message: "Check your current password."});
    }
    if (currentPassword === newPassword) {
        return res.status(400).json({message: "Choose a different password."});
    }
    // The User save hook hashes the password. Reject concurrent changes.
    user.$where = {password: user.password};
    user.password = newPassword;
    user.sessionVersion += 1;
    try {
        await user.save();
    } catch {
        return res.status(409).json({message: "Could not save. Sign in again and retry."});
    }
    return res.json({token: generateToken(user._id, user.sessionVersion)});
};
