import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, ArrowRight, PhoneCall, Send, Sparkles, AlertCircle } from 'lucide-react';
import { apiClient } from '../../api/client';
import { Mascot } from './Mascot';

export const CityAssistChat = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([
    { sender: 'bot', text: 'Hi there! Ask me about civic SLA timelines, reporting, rewards, or check your complaint status.', sources: [] }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);

  const quickActions = [
    { label: "Report an issue", link: "/report", hint: "Potholes, garbage, water leaks" },
    { label: "Track complaint", link: "/track", hint: "Check status using ticket ID" },
    { label: "Find civic services", link: "/services", hint: "Ward services & SLA deadlines" }
  ];

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!inputValue.trim() || isSending) return;

    const userText = inputValue.trim();
    setMessages(prev => [...prev, { sender: 'user', text: userText }]);
    setInputValue('');
    setIsSending(true);

    try {
      const res = await apiClient.post('/assist', { message: userText });
      setMessages(prev => [
        ...prev,
        {
          sender: 'bot',
          text: res?.reply || 'No response received.',
          sources: Array.isArray(res?.sources) ? res.sources : []
        }
      ]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          sender: 'bot',
          isError: true,
          text: err.message || 'Unable to reach CityAssist backend right now.',
          sources: []
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="bg-white rounded-card border border-gray-200/90 shadow-card flex flex-col overflow-hidden h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-navy-50 border border-navy-100 flex items-center justify-center shadow-sm shrink-0">
            <Mascot mood="wave" className="w-10 h-10" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2">
              CityAssist AI Assistant
            </h3>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">RAG & DB Grounded</span>
            </div>
          </div>
        </div>
      </div>

      {/* Body: Chat & Quick Actions */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-4 overflow-y-auto max-h-[360px]">
        {/* Messages */}
        <div className="space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.sender === 'bot' && (
                <div className="w-7 h-7 rounded-full bg-navy-50 text-navy-800 flex items-center justify-center shrink-0 border border-navy-100 text-xs">
                  {m.isError ? <AlertCircle className="w-3.5 h-3.5 text-red-600" /> : <Sparkles className="w-3.5 h-3.5 text-navy-800" />}
                </div>
              )}
              <div
                className={`p-3 rounded-xl text-xs sm:text-sm leading-relaxed max-w-[85%] ${
                  m.sender === 'user'
                    ? 'bg-navy-800 text-white rounded-br-none'
                    : m.isError
                      ? 'bg-red-50 text-red-700 border border-red-200 rounded-bl-none'
                      : 'bg-gray-50 text-gray-800 border border-gray-100 rounded-bl-none'
                }`}
              >
                <p>{m.text}</p>
                {m.sources && m.sources.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1.5 pt-1 border-t border-gray-200/70">
                    Sources: {m.sources.join(' • ')}
                  </p>
                )}
              </div>
            </div>
          ))}
          {isSending && (
            <div className="text-xs text-gray-400 italic pl-9">Searching civic knowledge base...</div>
          )}
        </div>

        {/* 3 Quick-Action Rows with Arrows */}
        <div className="space-y-2 pt-2 border-t border-gray-100">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Quick Actions</p>
          {quickActions.map((action, i) => (
            <button
              key={i}
              type="button"
              onClick={() => navigate(action.link)}
              className="w-full flex items-center justify-between p-2.5 rounded-lg border border-gray-200 hover:border-navy-800 hover:bg-navy-50/50 transition-all text-left group"
            >
              <div>
                <span className="text-xs sm:text-sm font-semibold text-gray-800 group-hover:text-navy-800 block">
                  {action.label}
                </span>
                <span className="text-xs text-gray-500 block">
                  {action.hint}
                </span>
              </div>
              <div className="w-6 h-6 rounded-full bg-gray-100 group-hover:bg-navy-800 group-hover:text-white flex items-center justify-center transition-colors">
                <ArrowRight className="w-3.5 h-3.5 text-gray-600 group-hover:text-white" />
              </div>
            </button>
          ))}
        </div>

        {/* Chat input */}
        <form onSubmit={handleSend} className="relative mt-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask about SLA hours, rewards, or your ticket..."
            disabled={isSending}
            className="w-full pl-3 pr-10 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-transparent"
          />
          <button
            type="submit"
            disabled={isSending || !inputValue.trim()}
            className="absolute right-1.5 top-1.5 p-1 rounded-md bg-navy-800 text-white hover:bg-navy-700 transition-colors disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Dark navy helpline card at bottom */}
      <div className="p-4 bg-navy-800 text-white m-3 rounded-xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-amber-400">
            <PhoneCall className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-200">Need help right away?</p>
            <p className="text-xs text-amber-400 font-bold tracking-wide">1800-120-2255 (Toll Free)</p>
            <p className="text-xs text-gray-400">24x7 Citizen Helpline</p>
          </div>
        </div>
      </div>
    </div>
  );
};
