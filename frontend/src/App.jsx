import React, { useState } from 'react';
import { fetchEventSource } from '@microsoft/fetch-event-source';
import { useChatStore } from './store/chatStore';
import { MessageList } from './components/MessageList';
import { ContextMonitor } from './components/ContextMonitor';

function App() {
  const [input, setInput] = useState('');
  const { 
    messages, 
    addUserMessage, 
    initAssistantMessage, 
    appendAssistantText, 
    addToolCallStart, 
    addToolCallResult,
    setTotalTokens,
    isStreaming,
    setStreaming
  } = useChatStore();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    const userText = input.trim();
    setInput('');
    addUserMessage(userText);
    setStreaming(true);
    
    // We append the user's message locally to what we send
    const messagesToSend = [...messages, { role: 'user', content: userText }];

    // Prepare assistant message block
    initAssistantMessage();

    try {
      await fetchEventSource(`${import.meta.env.VITE_BACKEND_URL}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: messagesToSend }),
        onmessage(ev) {
          try {
            const data = JSON.parse(ev.data);
            
            if (ev.event === 'text_delta') {
              appendAssistantText(data.delta);
            } else if (ev.event === 'tool_call_start') {
              addToolCallStart(data);
            } else if (ev.event === 'tool_result') {
              addToolCallResult(data);
            } else if (ev.event === 'done') {
              setTotalTokens(data.totalTokens);
            }
          } catch (err) {
            console.error('Error parsing SSE event data', err);
          }
        },
        onclose() {
          setStreaming(false);
        },
        onerror(err) {
          console.error('SSE Error:', err);
          setStreaming(false);
          throw err; // Stop retrying
        }
      });
    } catch (err) {
      console.error("Stream failed", err);
      setStreaming(false);
    }
  };

  return (
    <div className="app-container">
      <ContextMonitor />
      
      <div className="chat-container">
        <MessageList />
        
        <form className="input-area" onSubmit={handleSubmit}>
          <input 
            type="text" 
            value={input} 
            onChange={(e) => setInput(e.target.value)} 
            placeholder="Type a message..."
            disabled={isStreaming}
          />
          <button type="submit" disabled={!input.trim() || isStreaming}>
            Send
          </button>
        </form>
      </div>
    </div>
  );
}

export default App;
