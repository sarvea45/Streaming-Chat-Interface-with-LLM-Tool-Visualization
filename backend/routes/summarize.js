const express = require('express');
const OpenAI = require('openai');
const { calculateTokens } = require('../utils/tokens');

const router = express.Router();

router.post('/', async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages array is required' });
  }

  try {
    const openaiConfig = { apiKey: process.env.LLM_API_KEY };
    if (process.env.LLM_BASE_URL) {
      openaiConfig.baseURL = process.env.LLM_BASE_URL.endsWith('/') 
        ? process.env.LLM_BASE_URL 
        : process.env.LLM_BASE_URL + '/';
    }
    const openai = new OpenAI(openaiConfig);

    const systemPrompt = "Summarize the following conversation comprehensively. Retain all factual information, names, and decisions made, but condense the text as much as possible.";
    
    // Format conversation for the prompt
    const textToSummarize = messages.map(m => `${m.role.toUpperCase()}: ${m.content || (m.tool_calls ? 'Used tools' : '')}`).join('\n');

    const completion = await openai.chat.completions.create({
      model: process.env.LLM_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: textToSummarize }
      ]
    });

    const summaryContent = completion.choices[0].message.content;
    const summaryMessage = {
      role: 'assistant',
      content: "Conversation Summarized:\n\n" + summaryContent
    };

    const newTokens = calculateTokens([summaryMessage], process.env.LLM_MODEL || 'gpt-4o-mini');

    res.json({
      summaryMessage,
      newTotalTokens: newTokens
    });

  } catch (error) {
    console.error('Error summarizing:', error);
    res.status(500).json({ error: 'Failed to summarize conversation' });
  }
});

module.exports = router;
