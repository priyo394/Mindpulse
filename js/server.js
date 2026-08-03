import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';

const app = express();
app.use(express.json());
app.use(cors());

// আপনার আসল জেমিনি এপিআই কি এখানে বসানো হলো
const API_KEY = "AIzaSy...GleQ";

app.post('/gemini', async (postReq, postRes) => {
    try {
        const { prompt, systemInstruction } = postReq.body;

        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`;

        const apiResponse = await fetch(geminiUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                system_instruction: {
                    parts: { text: systemInstruction || "" }
                },
                contents: [
                    {
                        parts: [
                            { text: prompt }
                        ]
                    }
                ]
            })
        });

        const data = await apiResponse.json();

        if (!apiResponse.ok) {
            return postRes.status(apiResponse.status).json({ 
                error: data.error?.message || "Gemini API Error" 
            });
        }

        const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!replyText) {
            return postRes.status(500).json({ error: "Empty response from Gemini API" });
        }

        postRes.json({ reply: replyText });

    } catch (error) {
        console.error("Server Error:", error);
        postRes.status(500).json({ error: "Internal server connection failed." });
    }
});

app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});