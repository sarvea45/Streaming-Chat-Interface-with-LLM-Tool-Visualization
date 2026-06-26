import { create } from 'zustand';

export const useChatStore = create((set, get) => ({
  messages: [],
  totalTokens: 0,
  isStreaming: false,

  setStreaming: (isStreaming) => set({ isStreaming }),
  
  setTotalTokens: (tokens) => set({ totalTokens: tokens }),

  addUserMessage: (content) => set((state) => ({
    messages: [...state.messages, { role: 'user', content }]
  })),

  initAssistantMessage: () => set((state) => {
    // Only add a new assistant message if the last one isn't a tool message that hasn't been completed with text
    return {
      messages: [...state.messages, { role: 'assistant', content: '', tool_calls: [] }]
    };
  }),

  appendAssistantText: (delta) => set((state) => {
    const newMessages = [...state.messages];
    let lastMsg = newMessages[newMessages.length - 1];
    
    // If the last message is a tool result, start a new assistant message
    if (lastMsg && lastMsg.role !== 'assistant') {
      lastMsg = { role: 'assistant', content: '', tool_calls: [] };
      newMessages.push(lastMsg);
    }
    
    if (lastMsg && lastMsg.role === 'assistant') {
      // Create a copy of the object to trigger React.memo re-render
      newMessages[newMessages.length - 1] = {
        ...lastMsg,
        content: lastMsg.content + delta
      };
    }
    return { messages: newMessages };
  }),

  addToolCallStart: (toolCall) => set((state) => {
    const newMessages = [...state.messages];
    let lastMsg = newMessages[newMessages.length - 1];
    
    if (!lastMsg || lastMsg.role !== 'assistant') {
      lastMsg = { role: 'assistant', content: '', tool_calls: [] };
      newMessages.push(lastMsg);
    }
    
    // Create copy for immutability
    const updatedMsg = { ...lastMsg, tool_calls: lastMsg.tool_calls ? [...lastMsg.tool_calls] : [] };
    
    updatedMsg.tool_calls.push({
      id: toolCall.id,
      function: {
        name: toolCall.tool,
        arguments: toolCall.input
      },
      status: 'running'
    });

    newMessages[newMessages.length - 1] = updatedMsg;
    return { messages: newMessages };
  }),

  addToolCallResult: (resultData) => set((state) => {
    const newMessages = [...state.messages];
    
    for (let i = newMessages.length - 1; i >= 0; i--) {
      if (newMessages[i].tool_calls) {
        const tcIndex = newMessages[i].tool_calls.findIndex(t => t.id === resultData.id);
        if (tcIndex !== -1) {
          // Copy message and tool_calls array for immutability
          const updatedMsg = { ...newMessages[i], tool_calls: [...newMessages[i].tool_calls] };
          const updatedTc = { ...updatedMsg.tool_calls[tcIndex] };
          
          updatedTc.status = 'completed';
          updatedTc.result = resultData.result;
          updatedTc.durationMs = resultData.durationMs;
          
          updatedMsg.tool_calls[tcIndex] = updatedTc;
          newMessages[i] = updatedMsg;
          
          newMessages.push({
            role: 'tool',
            tool_call_id: resultData.id,
            content: String(resultData.result)
          });
          break;
        }
      }
    }
    
    return { messages: newMessages };
  }),

  setMessages: (messages) => set({ messages })
}));
