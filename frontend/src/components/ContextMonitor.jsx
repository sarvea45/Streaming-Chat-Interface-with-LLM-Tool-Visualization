import React, { useState } from 'react';
import { useChatStore } from '../store/chatStore';
import { Database, AlertTriangle } from 'lucide-react';

const TOKEN_WARNING_THRESHOLD = 3200; // Assuming 4000 limit, warn at 80%
const TOKEN_DANGER_THRESHOLD = 3800;

export const ContextMonitor = () => {
  const { totalTokens, messages, setMessages, setTotalTokens } = useChatStore();
  const [isCompressing, setIsCompressing] = useState(false);

  const tokenClass = totalTokens >= TOKEN_DANGER_THRESHOLD 
    ? 'danger' 
    : totalTokens >= TOKEN_WARNING_THRESHOLD ? 'warning' : '';

  const handleCompress = async () => {
    if (messages.length === 0) return;
    setIsCompressing(true);
    
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/chat/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages })
      });
      
      const data = await response.json();
      if (data.summaryMessage) {
        setMessages([data.summaryMessage]);
        setTotalTokens(data.newTotalTokens);
      }
    } catch (e) {
      console.error('Failed to compress context', e);
    } finally {
      setIsCompressing(false);
    }
  };

  return (
    <div className="sidebar" data-testid="context-monitor">
      <div className="sidebar-header">
        <h2>Context Monitor</h2>
        <span style={{color: 'var(--text-muted)', fontSize: '0.8rem'}}>LLM Context Window</span>
      </div>
      <div className="context-monitor">
        <div>
          <div style={{color: 'var(--text-muted)', marginBottom: '0.5rem', fontSize: '0.9rem'}}>Tokens Used</div>
          <div className={`token-count ${tokenClass}`} data-testid="total-tokens">
            {totalTokens.toLocaleString()}
          </div>
        </div>

        {tokenClass && (
          <div style={{display: 'flex', gap: '0.5rem', color: `var(--${tokenClass})`, fontSize: '0.85rem', alignItems: 'center'}}>
            <AlertTriangle size={14} /> 
            Approaching limit!
          </div>
        )}

        <button 
          className="compress-btn" 
          onClick={handleCompress}
          disabled={isCompressing || messages.length === 0}
          data-testid="compress-button"
        >
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem'}}>
            <Database size={16} />
            {isCompressing ? 'Compressing...' : 'Summarize & Compress'}
          </div>
        </button>
      </div>
    </div>
  );
};
