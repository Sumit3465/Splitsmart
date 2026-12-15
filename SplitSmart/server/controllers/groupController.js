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
            .populate("members", "name email guestGroup")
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
            .populate("members", "name email guestGroup")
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
            .populate("members", "name email guestGroup")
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
    const groupId = req.params.id;
    const bad = message => res.status(400).json({message});
    if (!mongoose.isObjectIdOrHexString(groupId)) return bad("Invalid group ID");
    const group = await Group.findById(groupId).select("+payments");
    if (!group) return res.status(404).json({message:"Group not found"});
    const owner = String(group.createdBy);
    if (owner !== String(req.user._id)) {
        return res.status(403).json({message:"Only the creator can edit this group."});
    }
    const conflict = () => res.status(409).json({message:"Group changed. Refresh before editing again."});
    const {name = group.name, description = group.description || "", guests = [],
        members = group.members.map(String), version} = req.body || {};
    if (version !== undefined && version !== group.__v) return conflict();
    if (typeof name !== "string" || !name.trim() || typeof description !== "string")
        return bad("Enter a group name and a valid description.");
    if (!Array.isArray(members) || !Array.isArray(guests) || guests.length > 50 ||
        guests.some(n => typeof n !== "string" || !n.trim() || n.trim().length > 60))
        return bad("Check the member list and guest names.");
    const ids = new Set([owner]);
    for (const m of members) {
        const id = typeof m === "string" ? m : m?._id || m?.id;
        if (!mongoose.isObjectIdOrHexString(id)) return bad("Invalid member.");
        ids.add(String(id).toLowerCase());
    }
    const existing = await User.find({_id:{$in:[...ids]},guestGroup:{$in:[null,groupId]}})
        .select("name guestGroup");
    if (existing.length !== ids.size) return bad("A member is unavailable. Refresh and try again.");
    const names = existing.filter(m => m.guestGroup).map(m => m.name.toLowerCase());
    names.push(...guests.map(n => n.trim().toLowerCase() + " (guest)"));
    if (names.length > 50 || new Set(names).size !== names.length)
        return bad("Use distinct guest names, up to 50 per group.");

    const removed = group.members.filter(id => !ids.has(String(id)));
    if (removed.length) {
        if (group.payments.some(p => removed.some(id => [p.from,p.to].includes(String(id)))))
            return res.status(409).json({message:"Members with payment history must stay in the group."});
        const affected = {$in:removed};
        if (await Expense.exists({group:groupId,$or:[{paidBy:affected},{participants:affected}]}) ||
            await Settlement.exists({group:groupId,$or:[{from:affected},{to:affected}]})) {
            return res.status(409).json({message:"Members linked to expenses or settlements must stay in the group."});
        }
    }
    const additions = guests.map(n => {
        const _id = new mongoose.Types.ObjectId();
        return {_id, guestGroup:groupId, name:n.trim()+" (Guest)", email:"guest-"+_id+"@example.invalid"};
    });
    let updated;
    try {
        if (additions.length) await User.insertMany(additions);
        updated = await Group.findOneAndUpdate(
            {_id:groupId,createdBy:req.user._id,__v:group.__v},
            {$set:{name:name.trim(),description:description.trim(),members:[...ids,...additions.map(m=>m._id)]},
             $inc:{__v:1}}, {new:true,runValidators:true});
    } finally {
        if (!updated && additions.length)
            await User.deleteMany({guestGroup:groupId,_id:{$in:additions.map(m=>m._id)}});
    }
    if (!updated) return conflict();
    if (removed.length) await User.deleteMany({guestGroup:groupId,_id:{$in:removed}});
    await updated.populate("members","name email guestGroup");
    await updated.populate("createdBy","name email");
    return res.json(updated);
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
