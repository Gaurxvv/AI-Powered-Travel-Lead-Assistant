import React, { useState, useRef, useEffect } from 'react';
import { Send, RotateCcw, Compass, ShieldAlert, UserCheck, Bot } from 'lucide-react';

function TypewriterContent({ content, isLatestAssistant, onTypingTick }) {
  const [displayedText, setDisplayedText] = useState(isLatestAssistant ? '' : content);

  useEffect(() => {
    if (!isLatestAssistant) {
      setDisplayedText(content);
      return;
    }

    let currentIndex = 0;
    setDisplayedText('');

    const interval = setInterval(() => {
      currentIndex += 2; // Types out 2 chars every 15ms for smooth streaming speed
      if (currentIndex >= content.length) {
        setDisplayedText(content);
        if (onTypingTick) onTypingTick();
        clearInterval(interval);
      } else {
        setDisplayedText(content.slice(0, currentIndex));
        if (onTypingTick) onTypingTick();
      }
    }, 15);

    return () => clearInterval(interval);
  }, [content, isLatestAssistant]);

  return <>{displayedText}</>;
}

export default function ChatPanel({
  messages,
  onSendMessage,
  isLoading,
  currentPhase,
  onResetConversation,
}) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSendMessage(input.trim());
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const lastMessageIndex = messages.length - 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--bg-panel)', borderRight: '1px solid var(--border-color)', transition: 'background-color 0.2s ease' }}>
      {/* Top Header */}
      <div style={{ padding: '14px 24px 8px 24px', background: 'var(--bg-panel)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflowX: 'auto' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500, flexShrink: 0 }}>Presets</span>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={() => onSendMessage("Hi! Planning a 7-day trip to Kyoto for 2 people with a $4000 budget in October 2026.")}
              className="pill-btn"
            >
              <Compass size={13} /> Kyoto 7-day Trip
            </button>
            <button
              onClick={() => onSendMessage("Hi, I'm Alex Vance, phone +1-555-0199, interested in Tokyo packages.")}
              className="pill-btn"
            >
              <UserCheck size={13} /> Early Contact Share
            </button>
            <button
              onClick={() => onSendMessage("I prefer not to share my phone number right now, just give me itinerary ideas.")}
              className="pill-btn"
            >
              <ShieldAlert size={13} /> Decline Contact
            </button>
          </div>
        </div>

        {/* Ultra Smooth Reset Button */}
        <button
          onClick={onResetConversation}
          className="btn-reset-smooth"
          title="Reset current conversation"
        >
          <RotateCcw size={13} className="reset-icon" /> Reset
        </button>
      </div>

      <div style={{ height: '1px', background: 'var(--border-subtle)', margin: '8px 0 0 0', flexShrink: 0 }} />

      {/* Messages Feed */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', background: 'var(--bg-panel)' }}>
        {messages.map((msg, index) => {
          const isUser = msg.role === 'user';
          const isLatestAssistant = !isUser && index === lastMessageIndex;

          return (
            <div
              key={index}
              className="animate-fade-in"
              style={{
                display: 'flex',
                gap: '12px',
                justifyContent: isUser ? 'flex-end' : 'flex-start',
                alignItems: 'flex-start',
              }}
            >
              {!isUser && (
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                  <Bot size={17} />
                </div>
              )}

              <div
                style={{
                  maxWidth: '72%',
                  padding: '14px 18px',
                  borderRadius: isUser ? '16px 16px 2px 16px' : '16px',
                  background: isUser ? 'var(--bg-chat-user)' : 'var(--bg-chat-assistant)',
                  color: isUser ? 'var(--text-user)' : 'var(--text-main)',
                  border: isUser ? 'none' : '1px solid var(--border-color)',
                  fontSize: '0.95rem',
                  lineHeight: '1.55',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {isUser ? (
                  msg.content
                ) : (
                  <TypewriterContent
                    content={msg.content}
                    isLatestAssistant={isLatestAssistant}
                    onTypingTick={scrollToBottom}
                  />
                )}
              </div>
            </div>
          );
        })}

        {/* Sleek Bot Profile Avatar with Pulsing Typing Dots */}
        {isLoading && (
          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <Bot size={17} />
            </div>
            <div
              style={{
                padding: '12px 18px',
                borderRadius: '16px 16px 16px 2px',
                background: 'var(--bg-chat-assistant)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <div style={{ padding: '16px 24px 20px 24px', background: 'var(--bg-panel)', flexShrink: 0 }}>
        <form
          onSubmit={handleSubmit}
          style={{
            border: '1.5px solid var(--border-focus)',
            borderRadius: '16px',
            padding: '14px 16px 12px 16px',
            background: 'var(--bg-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
          }}
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message or travel inquiry..."
            disabled={isLoading}
            rows={2}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-main)',
              fontSize: '0.95rem',
              outline: 'none',
              resize: 'none',
              fontFamily: 'inherit',
              lineHeight: '1.4',
              padding: 0,
              margin: 0,
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '12px', paddingTop: '2px' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500, userSelect: 'none' }}>
              Press Enter to send
            </span>
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              style={{
                background: input.trim() && !isLoading ? '#2563eb' : 'var(--border-color)',
                color: input.trim() && !isLoading ? '#ffffff' : 'var(--text-muted)',
                border: 'none',
                borderRadius: '10px',
                width: '34px',
                height: '34px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: input.trim() && !isLoading ? 'pointer' : 'not-allowed',
                transition: 'all 0.15s ease',
                flexShrink: 0,
                boxShadow: input.trim() && !isLoading ? '0 2px 6px rgba(37, 99, 235, 0.35)' : 'none',
              }}
            >
              <Send size={15} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
