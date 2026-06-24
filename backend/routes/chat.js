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

  const openai = new OpenAI({
    apiKey: process.env.LLM_API_KEY
  });

  const startTime = Date.now();
  let conversationHistory = [...messages];

  try {
    let streaming = true;

    while (streaming) {
      const stream = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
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
            // We only emit the start with whatever partial args we have so far
            sendEvent(res, 'tool_call_start', {
              id: tc.id,
              tool: tc.function.name,
              input: toolCallArgs
            });
          } else {
            // Append arguments to the ongoing tool call
            toolCallArgs += tc.function.arguments || "";
            // We could optionally emit updates, but the requirements just ask to emit start, then result
          }
        }

        // When the chunk finishes, finish_reason will be set
        if (chunk.choices[0]?.finish_reason === 'tool_calls') {
          // Time to execute the tool
          const toolStartTime = Date.now();
          const parsedArgs = JSON.parse(toolCallArgs);
          
          // Execute tool on server
          const result = await executeTool(currentToolCall.function.name, parsedArgs);
          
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
    const totalTokens = calculateTokens(conversationHistory, 'gpt-4o-mini');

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
