const express = require('express');
const admin = require('firebase-admin');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const serviceAccount = JSON.parse(
  Buffer.from(process.env.FIREBASE_CONFIG, 'base64').toString('utf8')
);

// Initialize Firebase
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Simple in-memory store (Replace with MongoDB/PostgreSQL in production)
const users = new Map();   // username -> { fcmToken, lastUpdated }

// ==================== REGISTER TOKEN ====================
app.post('/register-fcm-token', (req, res) => {
    const { username, fcmToken } = req.body;

    if (!username || !fcmToken) {
        return res.status(400).json({ error: "username and fcmToken are required" });
    }

    users.set(username, {
        fcmToken,
        lastUpdated: new Date()
    });

    console.log(`✅ Token registered for user: ${username}`);
    res.json({ success: true, message: "Token registered successfully" });
});

// ==================== SEND INCOMING CALL PUSH ====================
app.post('/send-incoming-call', async (req, res) => {
    const { calleeUsername, callId, callerUri, callerDisplayName = "Unknown" } = req.body;

    if (!calleeUsername || !callId) {
        return res.status(400).json({ error: "calleeUsername and callId are required" });
    }

    const user = users.get(calleeUsername);

    if (!user || !user.fcmToken) {
        console.log(`⚠️ User ${calleeUsername} is not online or has no token`);
        return res.status(404).json({ error: "User not online" });
    }

    const message = {
        token: user.fcmToken,
        priority: "high",
        data: {
            call_id: callId.toString(),
            remote_uri: callerUri,
            display_name: callerDisplayName
        },
        android: {
            priority: "high"
        }
    };

    try {
        const response = await admin.messaging().send(message);
        console.log(`📲 Incoming call push sent to ${calleeUsername}`);
        res.json({ success: true, messageId: response });
    } catch (error) {
        console.error("❌ Failed to send FCM push:", error);
        res.status(500).json({ error: "Failed to send notification" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 FoxLine Backend running on http://localhost:${PORT}`);
});