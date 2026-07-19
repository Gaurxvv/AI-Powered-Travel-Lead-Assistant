import React, { useState, useEffect } from 'react';
import ChatPanel from './components/ChatPanel';
import LeadProgressPanel from './components/LeadProgressPanel';
import { Compass, Sun, Moon } from 'lucide-react';

function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return 'conv_' + crypto.randomUUID().replace(/-/g, '').substring(0, 10);
  }
  return 'conv_' + Math.random().toString(36).substring(2, 9) + '_m';
}

export default function App() {
  const [conversationId, setConversationId] = useState(() => {
    return localStorage.getItem('travel_conv_id') || generateId();
  });

  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('travel_theme') === 'dark';
  });

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        "Hello! 👋\nWhere are you dreaming of traveling next, or what kind of trip are you looking to plan?",
    },
  ]);

  const [leadState, setLeadState] = useState({
    customer: { name: null, phone: null, email: null },
    travel: {
      destination: null,
      departureCity: null,
      travelDate: null,
      travellers: null,
      budget: null,
      duration: null,
      tripType: null,
      specialRequirements: null,
    },
    qualification: { leadScore: 0, confidence: 'Low', intentHistory: [] },
    status: 'active',
    phase: 'DISCOVERY',
    contactDeclined: false,
  });

  const [debugInfo, setDebugInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('travel_theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('travel_theme', 'light');
    }
  }, [isDarkMode]);

  useEffect(() => {
    localStorage.setItem('travel_conv_id', conversationId);
    fetch(`/api/leads/${conversationId}`)
      .then((res) => {
        if (res.ok) return res.json();
        return null;
      })
      .then((data) => {
        if (data) {
          setLeadState(data);
          if (data.history && data.history.length > 0) {
            setMessages(data.history);
          }
        }
      })
      .catch(() => {});
  }, [conversationId]);

  // Clean Right-to-Left sweep transition without DOM overlay elements
  const toggleDarkMode = () => {
    if (document.startViewTransition) {
      document.startViewTransition(() => {
        setIsDarkMode((prev) => !prev);
      });
    } else {
      setIsDarkMode((prev) => !prev);
    }
  };

  const handleSendMessage = async (userMessage) => {
    const newMessages = [...messages, { role: 'user', content: userMessage }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId, message: userMessage }),
      });

      if (!response.ok) {
        throw new Error(`Server status ${response.status}`);
      }

      const data = await response.json();
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
      if (data.leadState) {
        setLeadState(data.leadState);
      }
      if (data.debug) {
        setDebugInfo(data.debug);
      }
    } catch (error) {
      console.error('Error calling /api/chat:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I encountered an issue. Please ensure the backend server is running.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetConversation = async () => {
    try {
      await fetch(`/api/chat/${conversationId}`, { method: 'DELETE' });
    } catch (e) {}

    const newId = generateId();
    setConversationId(newId);
    setMessages([
      {
        role: 'assistant',
        content:
          "Hello! 👋\nWhere are you dreaming of traveling next, or what kind of trip are you looking to plan?",
      },
    ]);
    setLeadState({
      customer: { name: null, phone: null, email: null },
      travel: {
        destination: null,
        departureCity: null,
        travelDate: null,
        travellers: null,
        budget: null,
        duration: null,
        tripType: null,
        specialRequirements: null,
      },
      qualification: { leadScore: 0, confidence: 'Low', intentHistory: [] },
      status: 'active',
      phase: 'DISCOVERY',
      contactDeclined: false,
    });
    setDebugInfo(null);
  };

  return (
    <div className="app-layout">
      {/* Top Header */}
      <header className="app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: isDarkMode ? '#2563eb' : '#0f172a', color: '#ffffff', borderRadius: '10px', padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background-color 0.25s ease' }}>
            <Compass size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-main)', lineHeight: 1.2 }}>
              Travel Lead Assistant
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              Your AI-powered travel concierge
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            Session: {conversationId}
          </span>
          <span className="pill-live" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: 'var(--status-active-bg)', color: 'var(--status-active-text)', padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600 }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span> Live
          </span>

          {/* Right to Left View Transition Toggle */}
          <button
            onClick={toggleDarkMode}
            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-main)',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease',
            }}
          >
            {isDarkMode ? <Sun size={17} style={{ color: '#fbbf24' }} /> : <Moon size={17} style={{ color: '#475569' }} />}
          </button>
        </div>
      </header>

      {/* Main Grid Layout */}
      <main className="main-grid">
        <ChatPanel
          messages={messages}
          onSendMessage={handleSendMessage}
          isLoading={isLoading}
          currentPhase={leadState.phase || 'DISCOVERY'}
          onResetConversation={handleResetConversation}
        />
        <LeadProgressPanel leadState={leadState} debugInfo={debugInfo} />
      </main>
    </div>
  );
}
