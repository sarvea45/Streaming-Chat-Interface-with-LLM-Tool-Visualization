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
    const lastMsg = newMessages[newMessages.length - 1];
    if (lastMsg.role === 'assistant') {
      lastMsg.content += delta;
    }
    return { messages: newMessages };
  }),

  addToolCallStart: (toolCall) => set((state) => {
    const newMessages = [...state.messages];
    let lastMsg = newMessages[newMessages.length - 1];
    
    // If the last message isn't an assistant, or if we need a new tool call block,
    // usually a tool call comes after an assistant message is started.
    if (lastMsg.role !== 'assistant') {
      lastMsg = { role: 'assistant', content: '', tool_calls: [] };
      newMessages.push(lastMsg);
    }
    
    if (!lastMsg.tool_calls) lastMsg.tool_calls = [];
    lastMsg.tool_calls.push({
      id: toolCall.id,
      function: {
        name: toolCall.tool,
        arguments: toolCall.input
      },
      status: 'running' // custom status for UI
    });

    return { messages: newMessages };
  }),

  addToolCallResult: (resultData) => set((state) => {
    const newMessages = [...state.messages];
    
    // Find the tool call and update it
    for (let i = newMessages.length - 1; i >= 0; i--) {
      if (newMessages[i].tool_calls) {
        const tc = newMessages[i].tool_calls.find(t => t.id === resultData.id);
        if (tc) {
          tc.status = 'completed';
          tc.result = resultData.result;
          tc.durationMs = resultData.durationMs;
          
          // Also append the actual "tool" role message to the stream history
          // so that future compressions or requests have it.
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
