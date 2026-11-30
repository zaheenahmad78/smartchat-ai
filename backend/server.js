const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config({ override: true }); 

const connectDB = require('./config/db');
const Chat = require('./models/Chat');
const User = require('./models/User');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret_key_123";

connectDB();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// ✅ Nayi API Key
const GROQ_API_KEY=process.env.GROQ_API_KEY;

// ================= AUTH =================
app.post('/api/auth/signup', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) return res.status(400).json({ error: 'Required' });
        const existingUser = await User.findOne({ username });
        if (existingUser) return res.status(400).json({ error: 'Exists' });
        const hashedPassword = await bcrypt.hash(password, 10);
        await new User({ username, password: hashedPassword }).save();
        res.status(201).json({ message: 'Created' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(400).json({ error: 'Invalid' });
        }
        const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
        res.json({ token });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    try { req.userId = jwt.verify(token, JWT_SECRET).userId; next(); } 
    catch (error) { res.status(401).json({ error: 'Invalid token' }); }
};

// ================= CHAT =================
app.get('/api/chats', authenticate, async (req, res) => {
    try { res.json(await Chat.find({ userId: req.userId }).sort({ updatedAt: -1 })); } 
    catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/chats', authenticate, async (req, res) => {
    try {
        const newChat = new Chat({ userId: req.userId, messages: [] });
        await newChat.save();
        res.json(newChat);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/chats/:id', authenticate, async (req, res) => {
    try {
        const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
        if (!chat) return res.status(404).json({ error: 'Not found' });
        res.json(chat.messages);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/chats/:id/message', authenticate, async (req, res) => {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: 'Required' });
    
    try {
        const chat = await Chat.findOne({ _id: req.params.id, userId: req.userId });
        if (!chat) return res.status(404).json({ error: 'Not found' });
        
        if (chat.title === "New Chat" && chat.messages.length === 0) {
            chat.title = message.substring(0, 30) + (message.length > 30 ? "..." : "");
        }

        const fetch = await import('node-fetch');
        const response = await fetch.default('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_API_KEY}` },
            body: JSON.stringify({ 
                model: 'openai/gpt-oss-120b', 
                messages: [{ role: 'user', content: message }],
                temperature: 0.7,
                max_tokens: 500
            })
        });

        const data = await response.json();
        
        // ✅ Terminal mein check karne ke liye
        console.log("GROQ_RESPONSE:", JSON.stringify(data));

        if (data.error) return res.status(400).json({ error: data.error.message });

        // ✅ Agar choices khaali hain toh safe fallback
        const reply = data.choices?.[0]?.message?.content || "I could not generate a response.";
        
        chat.messages.push({ role: 'user', content: message }, { role: 'bot', content: reply });
        await chat.save();

        res.json({ reply: reply, text: reply, title: chat.title });
    } catch (error) { 
        console.log("SERVER_ERROR:", error);
        res.status(500).json({ error: error.message }); 
    }
});

module.exports = app;
if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => console.log(`✅ Server on http://localhost:${PORT}`));
}