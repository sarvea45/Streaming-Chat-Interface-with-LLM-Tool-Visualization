import React, { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { ChevronDown, ChevronUp, Wrench, Clock } from 'lucide-react';

export const ToolCallBlock = memo(({ toolCall }) => {
  const [showDetails, setShowDetails] = useState(false);
  const isRunning = toolCall.status === 'running';

  return (
    <div className="tool-block" data-testid="tool-call-block">
      <div className="tool-header">
        <div className="tool-header-left">
          {isRunning ? (
            <Wrench className="spinner" size={16} />
          ) : (
            <Wrench size={16} color="var(--accent)" />
          )}
          <span className="tool-title" data-testid="tool-name">
            {isRunning ? `Executing ${toolCall.function.name}...` : toolCall.function.name}
          </span>
        </div>
        <div className="tool-meta">
          {!isRunning && toolCall.durationMs && (
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={12} /> {toolCall.durationMs}ms
            </span>
          )}
          <button 
            className="tool-toggle"
            onClick={() => setShowDetails(!showDetails)}
          >
            {showDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>
      
      {showDetails && (
        <div className="tool-body">
          <div className="tool-section">
            <span className="tool-section-label">Input Args:</span>
            <div className="tool-code" data-testid="tool-input">
              {toolCall.function.arguments}
            </div>
          </div>
          
          {!isRunning && toolCall.result && (
            <div className="tool-section">
              <span className="tool-section-label">Output Result:</span>
              <div className="tool-code" data-testid="tool-result">
                {toolCall.result}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
