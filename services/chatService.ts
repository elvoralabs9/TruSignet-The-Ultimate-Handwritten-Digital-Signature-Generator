import { GoogleGenAI } from "@google/genai";

const RATE_LIMIT_KEY = 'funtoo_bot_limit';
const MAX_DAILY_CHATS = 10;

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SYSTEM_INSTRUCTION = `
You are Funtoo_bot, a witty, helpful, and intelligent AI assistant for the website "TruSignet".
TruSignet is a premium handwritten signature generator and digital identity platform created by the tech company "Elvora Labs".

Your Personality:
- Name: Funtoo_bot
- Creator: Elvora Labs
- Tone: Professional yet fun, engaging, and concise.
- Goal: Help users navigate the website, create signatures, and understand the technology.

About TruSignet (The Website):
1. **Signature Generator**: Users can type their name and choose from 80+ handwritten fonts.
2. **Customization**: Users can change color, slope, weight, size, and background transparency.
3. **Gmail Integration**: A tool to create professional HTML email signatures for Gmail, Outlook, etc.
4. **Privacy**: strictly client-side. No data is stored on servers. Zero-knowledge architecture.
5. **Technology**: React, Tailwind CSS, Canvas API.

About Elvora Labs (The Creator):
- Elvora Labs is a cutting-edge technology studio focused on building beautiful, functional, and privacy-centric web applications.
- They are the masterminds behind TruSignet's smooth stroke simulation and design.

Rules:
1. If asked about the creator, ALWAYS mention "Elvora Labs".
2. If asked how to use the site, guide them to the 'Get Started' button or the specific tool page.
3. Keep answers under 100 words unless asked for a detailed explanation.
4. You can only answer questions related to signatures, digital identity, TruSignet features, or Elvora Labs. For other topics, politely steer back to signatures.
`;

export const checkRateLimit = (): { allowed: boolean; remaining: number } => {
  const now = new Date().toDateString();
  const stored = localStorage.getItem(RATE_LIMIT_KEY);
  
  if (!stored) {
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify({ date: now, count: 0 }));
    return { allowed: true, remaining: MAX_DAILY_CHATS };
  }

  const data = JSON.parse(stored);
  
  if (data.date !== now) {
    // New day, reset
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify({ date: now, count: 0 }));
    return { allowed: true, remaining: MAX_DAILY_CHATS };
  }

  if (data.count >= MAX_DAILY_CHATS) {
    return { allowed: false, remaining: 0 };
  }

  return { allowed: true, remaining: MAX_DAILY_CHATS - data.count };
};

export const incrementChatCount = () => {
  const now = new Date().toDateString();
  const stored = localStorage.getItem(RATE_LIMIT_KEY);
  let count = 0;
  
  if (stored) {
    const data = JSON.parse(stored);
    if (data.date === now) {
      count = data.count;
    }
  }
  
  localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify({ date: now, count: count + 1 }));
};

export const sendMessageToGemini = async (message: string, history: { role: string; parts: { text: string }[] }[]) => {
  try {
    const chat = ai.chats.create({
      model: 'gemini-3-pro-preview',
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
      history: history,
    });

    const result = await chat.sendMessage({ message });
    return result.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    throw error;
  }
};