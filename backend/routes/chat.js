const express = require('express');
const OpenAI = require('openai');
const { toolsDefinition, executeTool } = require('../utils/tools');
const { calculateTokens } = require('../utils/tokens');

const router = express.Router();

// Helper to format SSE message
const sendEvent = (res, event, data) => {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
};

router.post('/', async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages array is required' });
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const openaiConfig = { apiKey: process.env.LLM_API_KEY };
  if (process.env.LLM_BASE_URL) {
    openaiConfig.baseURL = process.env.LLM_BASE_URL.endsWith('/') 
      ? process.env.LLM_BASE_URL 
      : process.env.LLM_BASE_URL + '/';
  }
  const openai = new OpenAI(openaiConfig);

  const startTime = Date.now();
  
  // Sanitize incoming messages from frontend state to strict OpenAI format
  let conversationHistory = messages.map(msg => {
    const sanitized = { role: msg.role, content: msg.content || "" };
    
    if (msg.tool_call_id) {
      sanitized.tool_call_id = msg.tool_call_id;
    }
    
    if (msg.tool_calls && msg.tool_calls.length > 0) {
      sanitized.tool_calls = msg.tool_calls.map(tc => ({
        id: tc.id,
        type: "function",
        function: {
          name: tc.function.name,
          arguments: typeof tc.function.arguments === 'string' 
            ? tc.function.arguments 
            : JSON.stringify(tc.function.arguments || {})
        }
      }));
    }
    
    return sanitized;
  });

  try {
    let streaming = true;
    let loopCount = 0;
    const MAX_LOOPS = 5;

    while (streaming && loopCount < MAX_LOOPS) {
      loopCount++;
      console.log(`--- LLM Request Loop ${loopCount} ---`);
      console.log(JSON.stringify(conversationHistory, null, 2));

      const stream = await openai.chat.completions.create({
        model: process.env.LLM_MODEL || 'gpt-4o-mini',
        messages: conversationHistory,
        tools: toolsDefinition,
        stream: true,
      });

      let currentToolCall = null;
      let toolCallArgs = "";

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;

        // If delta has content, it's normal text
        if (delta?.content) {
          sendEvent(res, 'text_delta', { delta: delta.content });
        }

        // If delta signals a tool call
        if (delta?.tool_calls) {
          const tc = delta.tool_calls[0];
          if (tc.id) {
            // New tool call starts
            currentToolCall = tc;
            toolCallArgs = tc.function.arguments || "";
          } else {
            // Append arguments to the ongoing tool call
            toolCallArgs += tc.function.arguments || "";
          }
        }

        // When the chunk finishes, finish_reason will be set
        if (chunk.choices[0]?.finish_reason === 'tool_calls') {
          // Time to execute the tool
          const toolStartTime = Date.now();
          const parsedArgs = JSON.parse(toolCallArgs);
          
          // Emit tool_call_start NOW that we have full arguments
          sendEvent(res, 'tool_call_start', {
            id: currentToolCall.id,
            tool: currentToolCall.function.name,
            input: parsedArgs
          });

          // Execute tool on server
          const result = await executeTool(currentToolCall.function.name, parsedArgs);
          console.log(`Tool ${currentToolCall.function.name} executed with args ${toolCallArgs}. Result: ${result}`);
          
          const durationMs = Date.now() - toolStartTime;

          sendEvent(res, 'tool_result', {
            id: currentToolCall.id,
            result: result,
            durationMs: durationMs
          });

          // Add the assistant's tool call message to history
          conversationHistory.push({
            role: 'assistant',
            content: null,
            tool_calls: [{
              id: currentToolCall.id,
              type: 'function',
              function: {
                name: currentToolCall.function.name,
                arguments: toolCallArgs
              }
            }]
          });

          // Add the tool's result to history
          conversationHistory.push({
            role: 'tool',
            tool_call_id: currentToolCall.id,
            content: String(result)
          });

          // Break inner loop to re-request LLM with updated history
          break;
        }

        if (chunk.choices[0]?.finish_reason === 'stop') {
          // Chat completed
          streaming = false;
        }
      }
    }

    const totalDuration = Date.now() - startTime;
    const totalTokens = calculateTokens(conversationHistory, process.env.LLM_MODEL || 'gpt-4o-mini');

    sendEvent(res, 'done', {
      totalTokens: totalTokens,
      durationMs: totalDuration
    });

  } catch (error) {
    console.error('Error in SSE stream:', error);
    sendEvent(res, 'error', { message: error.message });
  } finally {
    res.end();
  }
});

module.exports = router;
