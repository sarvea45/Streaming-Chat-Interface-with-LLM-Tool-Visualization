import React, { useRef, useEffect } from 'react';
import { useChatStore } from '../store/chatStore';
import { Message } from './Message';

export const MessageList = () => {
  const messages = useChatStore(state => state.messages);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="messages-list">
      {messages.map((msg, index) => (
        <Message key={index} message={msg} />
      ))}
      <div ref={bottomRef} />
    </div>
  );
};
