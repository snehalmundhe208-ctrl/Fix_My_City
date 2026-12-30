import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, PhoneCall, Send, Sparkles, AlertCircle, Minus, X } from 'lucide-react';
import { apiClient } from '../../api/client';
import { useCivic } from '../../context/CivicContext';
import { Mascot } from './Mascot';

export const CityAssistChat = () => {
  const navigate = useNavigate();
  const { portalContent } = useCivic();
  const helpline = portalContent?.orgSettings?.helpline;
  const [isOpen, setIsOpen] = useState(false);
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
    <>
      {/* Floating Panel when Open (380x560 on desktop, full-screen bottom sheet on mobile) */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="CityAssist Assistant"
          className="fixed z-50 bg-white border border-portal-borderStrong shadow-xl flex flex-col overflow-hidden inset-x-0 bottom-0 top-12 w-full rounded-t-[8px] sm:inset-auto sm:bottom-24 sm:right-5 sm:w-[380px] sm:h-[560px] sm:rounded-[4px]"
        >
          {/* Header: Mascot + CityAssist + Minimize/Close */}
          <div className="px-4 py-3 bg-navy-800 text-white flex items-center justify-between border-b-2 border-portal-saffron shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0">
                <Mascot mood="wave" className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-white leading-tight">
                  CityAssist
                </h3>
                <span className="text-[11px] text-amber-300 font-semibold block leading-tight">
                  RAG &amp; DB Grounded
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-[3px] text-gray-200 hover:text-white hover:bg-navy-700 transition-colors"
                aria-label="Minimize CityAssist"
                title="Minimize"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-[3px] text-gray-200 hover:text-white hover:bg-navy-700 transition-colors"
                aria-label="Close CityAssist"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body: Chat Messages + Quick Actions */}
          <div className="p-4 flex-1 flex flex-col justify-between space-y-3 overflow-y-auto bg-portal-bg">
            <div className="space-y-3">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.sender === 'bot' && (
                    <div className="w-7 h-7 rounded-full bg-white text-navy-800 flex items-center justify-center shrink-0 border border-portal-border text-xs">
                      {m.isError ? (
                        <AlertCircle className="w-3.5 h-3.5 text-status-breachedText" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-navy-800" aria-hidden="true" />
                      )}
                    </div>
                  )}
                  <div
                    className={`p-3 rounded-[3px] text-xs sm:text-sm leading-relaxed max-w-[85%] ${
                      m.sender === 'user'
                        ? 'bg-navy-800 text-white'
                        : m.isError
                          ? 'bg-status-breachedBg text-status-breachedText border border-status-breachedBorder/50'
                          : 'bg-white text-portal-text border border-portal-border'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.sources && m.sources.length > 0 && (
                      <p className="text-xs text-portal-textMuted mt-1.5 pt-1 border-t border-portal-border">
                        Sources: {m.sources.join(' • ')}
                      </p>
                    )}
                  </div>
                </div>
              ))}
              {isSending && (
                <div className="text-xs text-portal-textMuted italic pl-9">Searching civic knowledge base...</div>
              )}
            </div>

            {/* 3 Quick-Action Rows */}
            <div className="space-y-1.5 pt-3 border-t border-portal-border">
              <p className="text-xs font-bold uppercase tracking-wider text-portal-textMuted">Quick Actions</p>
              {quickActions.map((action, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate(action.link);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-[3px] bg-white border border-portal-border hover:border-navy-800 transition-colors text-left group"
                >
                  <div>
                    <span className="text-xs font-semibold text-portal-text group-hover:text-navy-800 block">
                      {action.label}
                    </span>
                    <span className="text-[11px] text-portal-textMuted block">
                      {action.hint}
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-portal-textMuted group-hover:text-navy-800 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          {/* Input & Helpline Footer */}
          <div className="p-3 bg-white border-t border-portal-border space-y-2.5 shrink-0">
            <form onSubmit={handleSend} className="relative">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask about SLA hours, rewards, or your ticket..."
                disabled={isSending}
                className="w-full min-h-[42px] pl-3 pr-11 py-2 text-xs sm:text-sm border border-portal-borderStrong rounded-[3px] focus:outline-none focus:border-navy-800 focus:ring-2 focus:ring-navy-800/20"
              />
              <button
                type="submit"
                disabled={isSending || !inputValue.trim()}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-[3px] bg-navy-800 text-white hover:bg-navy-700 transition-colors disabled:opacity-50"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            {helpline && (
              <div className="px-3 py-2 bg-navy-800 text-white rounded-[3px] flex items-center gap-2.5 text-xs">
                <PhoneCall className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <div className="flex items-center justify-between flex-1 gap-2">
                  <span className="text-gray-200 font-medium">24x7 Helpline</span>
                  <span className="text-amber-300 font-bold">{helpline}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating 60px Circular Launcher Button (Meta-AI style bottom-right) */}
      <div className={`fixed bottom-5 right-5 z-50 group ${isOpen ? 'hidden sm:block' : 'block'}`}>
        {/* Hover Tooltip */}
        <span
          role="tooltip"
          className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-[70px] top-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-1.5 rounded-[3px] bg-navy-900 text-white text-xs font-semibold border border-navy-700 shadow-md"
        >
          Ask CityAssist
        </span>

        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          aria-label={isOpen ? 'Close CityAssist' : 'Ask CityAssist'}
          aria-expanded={isOpen}
          title="Ask CityAssist"
          className="relative w-[60px] h-[60px] rounded-full bg-navy-800 border-2 border-portal-saffron text-white flex items-center justify-center shadow-lg hover:bg-navy-700 transition-colors focus-visible:ring-2 focus-visible:ring-portal-saffron focus-visible:ring-offset-2"
        >
          {/* Subtle pulse ring when closed */}
          {!isOpen && (
            <span
              className="absolute inset-0 rounded-full border-2 border-portal-saffron animate-ping opacity-35 pointer-events-none"
              aria-hidden="true"
            />
          )}
          <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center overflow-hidden">
            <Mascot mood="wave" className="w-10 h-10" />
          </div>
        </button>
      </div>
    </>
  );
};
