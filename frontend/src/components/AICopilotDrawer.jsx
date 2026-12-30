import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, Bot, User, Loader2, Cpu } from 'lucide-react';
import api from '../api/axios';

const QUICK_PROMPTS = [
  'Which products are generating the most revenue?',
  'Which products are running low on stock?',
  'How is the business performing compared to the previous month?',
  'Which expenses can be reduced?',
  'How are employees performing?',
  'What operational activities require immediate attention?',
];

// Lightweight bold/bullet renderer so AI replies read crisply without external markdown deps
const FormattedMessage = ({ text }) => {
  const renderBold = (str) =>
    str.split(/(\*\*[^*]+\*\*)/g).map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });

  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700">
      {text.split('\n').map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ')) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="text-indigo-500 font-bold mt-0.5">•</span>
              <span>{renderBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderBold(trimmed)}</p>;
      })}
    </div>
  );
};

const AICopilotDrawer = ({ open, onClose }) => {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      engine: 'ready',
      text: 'Hello! I am **MartPulse AI**, your live supermarket operations copilot.\n\nAsk me anything about **revenue, profit, MoM growth, low stock, expiring goods, expenses, staff performance, or pending customer dues** — every answer pulls live MongoDB data.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeEngine, setActiveEngine] = useState('data-backed-engine');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendQuestion = async (q) => {
    const question = (q ?? input).trim();
    if (!question || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setInput('');
    setLoading(true);

    try {
      const { data } = await api.post('/ai/ask', { question });
      setActiveEngine(data.engine || 'data-backed-engine');
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.answer,
          engine: data.engine,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Sorry, I couldn't fetch live insights right now: ${err.response?.data?.message || err.message}`,
          engine: 'error',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[2px] no-print">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">AI Business Copilot</h3>
              <p className="text-[11px] text-indigo-100 flex items-center gap-1.5 mt-0.5">
                <Cpu className="w-3 h-3" />
                {activeEngine === 'gemini' ? 'Live Gemini + MongoDB' : 'Live MongoDB Decision Engine'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
            aria-label="Close AI Copilot"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white text-sm rounded-tr-sm'
                    : 'bg-white border border-slate-200 rounded-tl-sm'
                }`}
              >
                {msg.role === 'user' ? msg.text : <FormattedMessage text={msg.text} />}
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-2.5 items-center">
              <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-500 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                Analyzing live store metrics...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick prompts */}
        <div className="px-4 py-3 border-t border-slate-100 bg-white">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Quick Owner Questions
          </p>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                onClick={() => sendQuestion(chip)}
                disabled={loading}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium border border-indigo-100 transition-colors text-left"
              >
                {chip.replace('Which products are ', '').replace('What operational activities require ', 'What needs ')}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion();
          }}
          className="p-4 border-t border-slate-200 bg-white flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about sales, stock, profit, staff..."
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold flex items-center justify-center transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default AICopilotDrawer;
