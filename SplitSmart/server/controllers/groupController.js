const mongoose = require("mongoose");
const Group = require("../models/Group");
const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const User = require("../models/User");

// @desc    Get all groups for current user
// @route   GET /api/groups
// @access  Private
const getGroups = async (req, res) => {
    try {
        const groups = await Group.find({
            members: req.user._id
        })
            .populate("members", "name email")
            .populate("createdBy", "name email")
            .sort({ updatedAt: -1 });

        return res.json(groups);
    } catch (error) {
        console.error("Get groups error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc    Create a new group
// @route   POST /api/groups
// @access  Private
const createGroup = async (req, res) => {
    try {
        const { name, description, members = [] } = req.body;

        if (!name || name.trim().length === 0) {
            return res.status(400).json({ message: "Group name is required" });
        }

        // Always include the logged in user as a member
        const memberIds = new Set();
        memberIds.add(req.user._id.toString());

        const { guests = [] } = req.body;
        if (!Array.isArray(members) || !Array.isArray(guests) || guests.length > 50 ||
            guests.some(n => typeof n !== "string" || !n.trim() || n.length > 60) ||
            new Set(guests.map(n => n.trim().toLowerCase())).size !== guests.length)
            return res.status(400).json({message: "Use distinct guest names (1–60 characters, max 50 guests)."});
        for (const m of members) {
            const id = typeof m === "string" ? m : m?._id || m?.id;
            if (typeof id !== "string") return res.status(400).json({message:"Invalid member"});
            const filter = mongoose.isObjectIdOrHexString(id) ? {_id:id} : {email:id.trim().toLowerCase()};
            const user = await User.findOne({...filter, guestGroup:null});
            if (!user) return res.status(400).json({message:"Member unavailable. Search again or add a guest."});
            memberIds.add(String(user._id));
        }
        const groupId = new mongoose.Types.ObjectId();
        const rows = guests.map((n,i) => ({
            _id: new mongoose.Types.ObjectId(), guestGroup: groupId,
            name: n.trim() + " (Guest)", email: "guest-" + groupId + "-" + i + "@example.invalid"
        }));
        rows.forEach(row => memberIds.add(String(row._id)));
        const group = new Group({
            _id: groupId,
            name: name.trim(),
            description: description ? description.trim() : "",
            members: Array.from(memberIds),
            createdBy: req.user._id
        });

        await group.validate();
        try {
            if (rows.length) await User.insertMany(rows);
            await group.save();
        } catch (err) {
            if (rows.length) await User.deleteMany({guestGroup: groupId});
            throw err;
        }
        const populatedGroup = await Group.findById(group._id)
            .populate("members", "name email")
            .populate("createdBy", "name email");

        return res.status(201).json(populatedGroup);
    } catch (error) {
        console.error("Create group error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc    Get a single group by ID
// @route   GET /api/groups/:id
// @access  Private
const getGroupById = async (req, res) => {
    try {
        const groupId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(groupId)) {
            return res.status(400).json({ message: "Invalid group ID format" });
        }

        const group = await Group.findById(groupId)
            .populate("members", "name email")
            .populate("createdBy", "name email");

        if (!group) {
            return res.status(404).json({ message: "Group not found" });
        }

        // Check if user is a member
        const isMember = group.members.some(
            (m) => m._id.toString() === req.user._id.toString()
        );
        if (!isMember) {
            return res.status(403).json({ message: "Not authorized to access this group" });
        }

        return res.json(group);
    } catch (error) {
        console.error("Get group by ID error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc    Update a group
// @route   PUT /api/groups/:id
// @access  Private
const updateGroup = async (req, res) => {
    try {
        const groupId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(groupId)) {
            return res.status(400).json({ message: "Invalid group ID format" });
        }

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({ message: "Group not found" });
        }

        // Check if user is a member
        const isMember = group.members.some(
            (m) => m.toString() === req.user._id.toString()
        );
        if (!isMember) {
            return res.status(403).json({ message: "Not authorized to update this group" });
        }

        const { name, description, members } = req.body;

        if (name && name.trim().length > 0) {
            group.name = name.trim();
        }
        if (description !== undefined) {
            group.description = description.trim();
        }

        if (members && Array.isArray(members)) {
            const memberIds = new Set();
            memberIds.add(req.user._id.toString()); // Keep current user

            for (const m of members) {
                let id = typeof m === "string" ? m : m?._id || m?.id;
                if (id && mongoose.Types.ObjectId.isValid(id)) {
                    if (!await User.exists({_id:id, guestGroup: {$in:[null, group._id]}}))
                        return res.status(400).json({message:"Invalid member"});
                    memberIds.add(id.toString());
                }
            }
            group.members = Array.from(memberIds);
        }

        await group.save();

        const updated = await Group.findById(group._id)
            .populate("members", "name email")
            .populate("createdBy", "name email");

        return res.json(updated);
    } catch (error) {
        console.error("Update group error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

// @desc    Delete a group
// @route   DELETE /api/groups/:id
// @access  Private
const deleteGroup = async (req, res) => {
    try {
        const groupId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(groupId)) {
            return res.status(400).json({ message: "Invalid group ID format" });
        }

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({ message: "Group not found" });
        }

        if (String(group.createdBy) !== String(req.user._id)) {
            return res.status(403).json({ message: "Only the group creator can delete this group." });
        }

        const deleted = await Group.findOneAndDelete({ _id: groupId, createdBy: req.user._id });
        if (!deleted) return res.status(404).json({ message: "Group no longer available" });
        await User.deleteMany({guestGroup:groupId});
        // Cascade delete expenses & settlements
        await Expense.deleteMany({ group: groupId });
        await Settlement.deleteMany({ group: groupId });

        return res.json({ message: "Group and its associated records deleted successfully" });
    } catch (error) {
        console.error("Delete group error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
};

module.exports = {
    getGroups,
    createGroup,
    getGroupById,
    updateGroup,
    deleteGroup
};
