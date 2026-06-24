require('dotenv').config();
const express = require('express');
const cors = require('cors');

const chatRouter = require('./routes/chat');
const summarizeRouter = require('./routes/summarize');

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy' });
});

app.use('/api/chat/stream', chatRouter);
app.use('/api/chat/summarize', summarizeRouter);

app.listen(port, () => {
  console.log(`Backend proxy listening on port ${port}`);
});
