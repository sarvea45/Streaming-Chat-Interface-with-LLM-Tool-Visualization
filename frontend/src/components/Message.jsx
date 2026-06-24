import React, { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import { ToolCallBlock } from './ToolCallBlock';

export const Message = memo(({ message }) => {
  // Do not render tool results as normal messages; they are handled via ToolCallBlocks inside assistant messages
  if (message.role === 'tool') return null;

  return (
    <div className={`message-wrapper ${message.role}`}>
      <div className="message-bubble">
        {/* Render tool calls if present */}
        {message.tool_calls && message.tool_calls.map(tc => (
          <ToolCallBlock key={tc.id} toolCall={tc} />
        ))}
        
        {/* Render content */}
        {message.content && (
          <div className="markdown" data-testid={message.role === 'assistant' ? 'assistant-message-text' : undefined}>
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
});
