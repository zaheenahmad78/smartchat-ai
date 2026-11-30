const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
    // Har chat ek specific user ki hogi
    userId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User', 
        required: true 
    },
    // Chat ka naam (jo pehle message se banega)
    title: { 
        type: String, 
        default: "New Chat" 
    },
    messages: [
        {
            role: { type: String, required: true }, // 'user' ya 'bot'
            content: { type: String, required: true }
        }
    ]
}, { timestamps: true });

module.exports = mongoose.model('Chat', chatSchema);