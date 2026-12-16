const express = require("express");
const router = express.Router();
const {
    updateProfile, changePassword,
    registerUser,
    loginUser,
    getMe,
    searchUsers
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", protect, getMe);
router.patch("/me", protect, updateProfile);
router.put("/password", protect, changePassword);
router.get("/search", protect, searchUsers);

module.exports = router;
