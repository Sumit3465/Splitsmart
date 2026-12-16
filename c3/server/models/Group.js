const mongoose = require("mongoose");

const groupSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Group name is required"],
            trim: true
        },
        description: {
            type: String,
            trim: true,
            default: ""
        },
        inviteHash: {type:String, select:false, index:true, sparse:true},
        inviteExpires: {type:Date, select:false},
        payments: {
            select:false,
            default:[],
            type:[new mongoose.Schema({
                from:String, to:String, fromName:String, toName:String,
                paise:Number, state:{type:String,enum:['pending','confirmed','cancelled','rejected']},
                guestReceipt:Boolean
            }, {timestamps:true})]
        },
        members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Group", groupSchema);
