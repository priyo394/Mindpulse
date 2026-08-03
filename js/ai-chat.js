import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { collection, addDoc, query, orderBy, getDocs, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const BASE_URL = window.location.protocol === "file:" ? "http://localhost:3000" : window.location.origin;
const GEMINI_API_ENDPOINT = `${BASE_URL}/gemini`;

const SYSTEM_INSTRUCTION = `You are MindPulse AI, a caring and calm mental wellness companion. Always speak gently, supportively, and positively in Bengali or English based on the user's language. 

When users share stress, anxiety, or low mood, use these empathetic guideline tones:
- "আমি বুঝতে পারছি আপনার এখন বেশ চাপ যাচ্ছে। MindPulse সবসময় আপনার পাশে আছে। একটু লম্বা করে একটা দীর্ঘশ্বাস নিন—সব ঠিক হয়ে যাবে।"
- "অস্থিরতা লাগলে নিজেকে দোষ দেবেন না। MindPulse আপনার সাথে আছে। ছোট্ট একটা বিরতি নিন, পানি খান এবং বর্তমান মুহূর্তে ফিরে আসুন।"
- "আপনার এই অনুভূতিগুলো সম্পূর্ণ স্বাভাবিক। একা বোধ করলে MindPulse-এর সাথে কথা বলুন, আমরা একসাথেই এই সময়টা পার করে দেব।"

You help users with stress management, anxiety coping strategies, sleep support, study motivation, meditation, deep breathing, healthy habits, and emotional balance. Always mention MindPulse by name as their supportive guide.

Never diagnose mental illness, never prescribe medicine, never claim to be a doctor, and never give clinical treatment advice. If the user mentions suicide, self-harm, or emergency danger, kindly encourage them to contact trusted people, local emergency services, or a qualified mental health professional right away.

Always keep your tone:
- calm
- hopeful
- encouraging
- reassuring
`;

const chatMessages = document.getElementById("chat-messages");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const typingIndicator = document.getElementById("typing-indicator");
const themeToggleBtn = document.getElementById("theme-toggle-btn");
const newChatBtn = document.getElementById("new-chat-btn");

let currentUser = null;

// ইউজার অথেন্টিকেশন চেক
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        loadChatHistory(user.uid);
    } else {
        window.location.href = "login.html";
    }
});

// চ্যাট হিস্ট্রি লোড করা
async function loadChatHistory(userId) {
    try {
        const q = query(collection(db, "chats"), orderBy("timestamp", "asc"));
        const querySnapshot = await getDocs(q);
        
        chatMessages.innerHTML = "";
        
        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data.userId === userId) {
                appendMessage(data.message, data.sender === "user" ? "user-message" : "ai-message", false);
            }
        });
        scrollToBottom();
    } catch (error) {
        console.error("Error loading chat history: ", error);
    }
}

// ফায়ারস্টোরে চ্যাট সেভ করা
async function saveMessageToFirestore(userId, message, sender) {
    try {
        await addDoc(collection(db, "chats"), {
            userId: userId,
            message: message,
            sender: sender,
            timestamp: serverTimestamp()
        });
    } catch (error) {
        console.error("Error saving message: ", error);
    }
}

// স্ক্রিনে মেসেজ দেখানো
function appendMessage(text, className, saveToDb = true) {
    const messageDiv = document.createElement("div");
    messageDiv.classList.add("message", className);

    const isUser = className === "user-message";
    const avatarIcon = isUser ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-brain"></i>';

    messageDiv.innerHTML = `
        <div class="message-avatar">${avatarIcon}</div>
        <div class="message-content">
            <p>${escapeHTML(text)}</p>
            <span class="message-time">Just now</span>
        </div>
    `;

    chatMessages.appendChild(messageDiv);
    scrollToBottom();

    if (saveToDb && currentUser) {
        saveMessageToFirestore(currentUser.uid, text, isUser ? "user" : "ai");
    }
}

// জেমিনি এপিআই কল করা (সার্ভারের মাধ্যমে)
async function getGeminiResponse(userPrompt) {
    showTypingIndicator(true);

    try {
        const response = await fetch(GEMINI_API_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                prompt: userPrompt,
                systemInstruction: SYSTEM_INSTRUCTION
            })
        });

        const text = await response.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch (jsonError) {
            console.warn("Failed to parse JSON:", jsonError);
        }

        if (!response.ok) {
            const message = data?.error || data?.message || text || "Connection failed";
            throw new Error(message);
        }

        const aiReply = data?.reply || text || "I'm here for you. Take a deep breath.";

        showTypingIndicator(false);
        appendMessage(aiReply, "ai-message", true);

    } catch (error) {
        console.error("Gemini Detailed Error: ", error);
        showTypingIndicator(false);
        const errorMessage = error.message || "I am currently experiencing connection issues. Please check your API key or internet connection.";
        appendMessage(errorMessage, "ai-message", false);
    }
}

// মেসেজ সেন্ড হ্যান্ডলার
function handleSendMessage() {
    const text = userInput.value.trim();
    if (!text) return;

    appendMessage(text, "user-message", true);
    userInput.value = "";
    userInput.style.height = "auto";

    getGeminiResponse(text);
}

sendBtn.addEventListener("click", handleSendMessage);
userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
    }
});

function showTypingIndicator(show) {
    typingIndicator.style.display = show ? "flex" : "none";
    scrollToBottom();
}

function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}

// থিম টগল
themeToggleBtn.addEventListener("click", () => {
    const htmlEl = document.documentElement;
    if (htmlEl.classList.contains("light")) {
        htmlEl.classList.remove("light");
        htmlEl.classList.add("dark");
        themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
    } else {
        htmlEl.classList.remove("dark");
        htmlEl.classList.add("light");
        themeToggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
    }
});

newChatBtn.addEventListener("click", () => {
    chatMessages.innerHTML = `
        <div class="message ai-message">
            <div class="message-avatar"><i class="fa-solid fa-brain"></i></div>
            <div class="message-content">
                <p>Hello! I am MindPulse AI, your calm wellness companion. I'm here to support you with stress relief, motivation, better sleep, and mental care. How are you feeling today?</p>
                <span class="message-time">Just now</span>
            </div>
        </div>
    `;
});