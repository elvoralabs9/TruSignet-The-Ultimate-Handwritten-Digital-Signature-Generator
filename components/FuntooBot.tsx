import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Bot, User, Sparkles, Mic, Volume2, VolumeX } from 'lucide-react';
import { sendMessageToGemini, checkRateLimit, incrementChatCount } from '../services/chatService';

interface FuntooBotProps {
  isOpen: boolean;
  onClose: () => void;
  darkMode: boolean;
}

interface Message {
  role: 'user' | 'model';
  text: string;
}

// Sound effects URLs (using lightweight CDN assets)
const MSG_SOUND = "https://assets.mixkit.co/active_storage/sfx/2346/2346-preview.mp3"; // Subtle pop
const ERROR_SOUND = "https://assets.mixkit.co/active_storage/sfx/2572/2572-preview.mp3"; // Error beep

const FuntooBot: React.FC<FuntooBotProps> = ({ isOpen, onClose, darkMode }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: "Hi! I'm Funtoo_bot 🤖 created by Elvora Labs. How can I help you with your signature today?" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [remainingChats, setRemainingChats] = useState(10);
  const [isListening, setIsListening] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  
  // Animation state
  const [isVisible, setIsVisible] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Handle Open/Close Animations
  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
    } else {
      const timer = setTimeout(() => setIsVisible(false), 300); // Wait for transition
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const { remaining } = checkRateLimit();
    setRemainingChats(remaining);
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isVisible]); // Scroll when messages change or chat opens

  // Play sound on new model message
  useEffect(() => {
    if (messages.length > 0 && messages[messages.length - 1].role === 'model' && soundEnabled && isOpen) {
       const audio = new Audio(MSG_SOUND);
       audio.volume = 0.5;
       audio.play().catch(e => console.log("Audio play failed", e));
    }
  }, [messages, soundEnabled, isOpen]);

  const handleVoiceInput = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      
      if (isListening) {
        recognitionRef.current?.stop();
        setIsListening(false);
        return;
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(prev => prev + (prev ? ' ' : '') + transcript);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } else {
      alert("Voice input is not supported in this browser.");
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const { allowed, remaining } = checkRateLimit();
    if (!allowed) {
      setMessages(prev => [...prev, { role: 'model', text: "You've reached your daily limit of 10 chats. Come back tomorrow! 🌙" }]);
      if (soundEnabled) {
          const audio = new Audio(ERROR_SOUND);
          audio.volume = 0.3;
          audio.play().catch(() => {});
      }
      return;
    }

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsLoading(true);

    try {
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const responseText = await sendMessageToGemini(userMsg, history);
      
      incrementChatCount();
      setRemainingChats(remaining - 1);
      
      if (responseText) {
        setMessages(prev => [...prev, { role: 'model', text: responseText }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, { role: 'model', text: "Oops! My circuits got tangled. Please try again later." }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isVisible && !isOpen) return null;

  return (
    <div 
      className={`fixed bottom-4 right-4 z-[100] w-[90vw] md:w-[400px] h-[600px] max-h-[80vh] rounded-3xl shadow-2xl flex flex-col border overflow-hidden transition-all duration-300 ease-in-out transform ${
        isOpen ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-10 scale-95 pointer-events-none'
      } ${darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'}`}
    >
      {/* Header */}
      <div className="p-4 border-b border-indigo-500/20 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-md">
            <Bot size={24} />
          </div>
          <div>
            <h3 className="font-bold text-lg leading-none">Funtoo_bot</h3>
            <p className="text-[10px] opacity-80 uppercase tracking-widest">By Elvora Labs</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
            <button onClick={() => setSoundEnabled(!soundEnabled)} className="p-2 hover:bg-white/20 rounded-full transition-colors" title={soundEnabled ? "Mute" : "Unmute"}>
                {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition-colors">
            <X size={20} />
            </button>
        </div>
      </div>

      {/* Chat Area */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide ${darkMode ? 'bg-slate-900' : 'bg-slate-50'}`}>
        <div className="flex justify-center">
           <span className="text-[10px] bg-indigo-500/10 text-indigo-500 px-3 py-1 rounded-full border border-indigo-500/20">
             Daily Limit: {remainingChats}/10 Messages
           </span>
        </div>
        
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
            {msg.role === 'model' && (
              <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center flex-shrink-0 text-indigo-600 dark:text-indigo-300">
                <Sparkles size={14} />
              </div>
            )}
            <div className={`max-w-[80%] p-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
              msg.role === 'user' 
                ? 'bg-indigo-600 text-white rounded-br-none' 
                : darkMode ? 'bg-slate-800 text-slate-200 rounded-bl-none' : 'bg-white border border-slate-200 text-slate-700 rounded-bl-none'
            }`}>
              {msg.text}
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0 text-slate-600 dark:text-slate-300">
                <User size={14} />
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3 justify-start animate-in fade-in duration-300">
             <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center flex-shrink-0">
                <Sparkles size={14} />
             </div>
             <div className={`p-4 rounded-2xl rounded-bl-none ${darkMode ? 'bg-slate-800' : 'bg-white border border-slate-200'}`}>
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></div>
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></div>
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></div>
                </div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <form onSubmit={handleSend} className={`p-4 border-t ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <div className="relative flex items-center gap-2">
            <button
                type="button"
                onClick={handleVoiceInput}
                className={`p-3 rounded-xl transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700'}`}
                title="Voice Input"
            >
                <Mic size={18} />
            </button>
          <div className="relative flex-1">
            <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={remainingChats <= 0 || isLoading}
                placeholder={isListening ? "Listening..." : "Ask Elvora Labs..."}
                className={`w-full pl-4 pr-12 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${
                darkMode 
                    ? 'bg-slate-800 text-white placeholder-slate-500 border-slate-700' 
                    : 'bg-slate-100 text-slate-900 placeholder-slate-400 border-slate-200'
                } border`}
            />
            <button 
                type="submit" 
                disabled={!input.trim() || remainingChats <= 0 || isLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
                <Send size={16} />
            </button>
          </div>
        </div>
        <div className="text-center mt-2">
            <span className="text-[10px] opacity-40 font-semibold tracking-wider uppercase">Powered by Elvora Labs</span>
        </div>
      </form>
    </div>
  );
};

export default FuntooBot;