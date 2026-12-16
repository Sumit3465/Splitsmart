const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            trim: true,
            lowercase: true
        },

        // Guest members belong to a specific group
        upiId: { type: String, select: false },
        sessionVersion: { type: Number, default: 0 },
        guestGroup: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Group",
            default: null
        },

        // Password is required only for registered users
        password: {
            type: String,
            required: function () {
                return !this.guestGroup;
            }
        }
    },
    {
        timestamps: true
    }
);

// Encrypt passwords before saving
userSchema.pre("save", async function (next) {
    if (!this.password || !this.isModified("password")) {
        return next();
    }

    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Compare passwords during login
userSchema.methods.matchPassword = async function (
    enteredPassword
) {
    if (this.guestGroup || !this.password) {
        return false;
    }

    return await bcrypt.compare(
        enteredPassword,
        this.password
    );
};

// Remove password from JSON responses
userSchema.methods.toJSON = function () {
    const obj = this.toObject();
    delete obj.password;
    delete obj.upiId;
    return obj;
};

module.exports = mongoose.model("User", userSchema);
