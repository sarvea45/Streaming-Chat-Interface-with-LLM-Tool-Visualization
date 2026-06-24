const { evaluate } = require('mathjs');

// Hardcoded documents for the knowledge base
const KNOWLEDGE_BASE = [
  "Our company was founded in 2015 and has grown to over 500 employees.",
  "The Atlas project is scheduled to launch in Q3.",
  "The new health insurance policy will take effect starting next January.",
  "Please contact IT support via the internal portal for hardware requests.",
  "The annual company retreat is usually held in the mountains during the summer."
];

let extractorPipeline = null;

// Initialize the embedding pipeline
async function getExtractor() {
  if (!extractorPipeline) {
    const { pipeline } = await import('@xenova/transformers');
    // using a lightweight feature extraction model
    extractorPipeline = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
      quantized: true,
    });
  }
  return extractorPipeline;
}

// Helper to calculate cosine similarity between two vectors
function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] ** 2;
    normB += vecB[i] ** 2;
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

const toolsDefinition = [
  {
    type: "function",
    function: {
      name: "calculator",
      description: "Evaluate a mathematical expression safely.",
      parameters: {
        type: "object",
        properties: {
          expression: {
            type: "string",
            description: "The mathematical expression to evaluate. Example: '50 * 12'."
          }
        },
        required: ["expression"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_current_time",
      description: "Get the current time in a specified timezone.",
      parameters: {
        type: "object",
        properties: {
          timezone: {
            type: "string",
            description: "The timezone string, e.g., 'America/New_York' or 'UTC'."
          }
        },
        required: ["timezone"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "search_knowledge_base",
      description: "Search the internal knowledge base for information.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "The search query."
          }
        },
        required: ["query"]
      }
    }
  }
];

async function executeTool(toolName, args) {
  if (toolName === 'calculator') {
    try {
      // mathjs evaluate is a safe math parser, NOT eval()
      const result = evaluate(args.expression);
      return String(result);
    } catch (e) {
      return `Error calculating: ${e.message}`;
    }
  }

  if (toolName === 'get_current_time') {
    try {
      const date = new Date();
      // Format time in the requested timezone
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: args.timezone,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        timeZoneName: 'short'
      });
      return formatter.format(date);
    } catch (e) {
      return `Error getting time: ${e.message}`;
    }
  }

  if (toolName === 'search_knowledge_base') {
    try {
      const extractor = await getExtractor();
      const queryResult = await extractor(args.query, { pooling: 'mean', normalize: true });
      const queryEmbedding = Array.from(queryResult.data);

      let bestMatch = "";
      let highestSim = -1;

      for (const doc of KNOWLEDGE_BASE) {
        const docResult = await extractor(doc, { pooling: 'mean', normalize: true });
        const docEmbedding = Array.from(docResult.data);
        const sim = cosineSimilarity(queryEmbedding, docEmbedding);
        
        if (sim > highestSim) {
          highestSim = sim;
          bestMatch = doc;
        }
      }

      return bestMatch;
    } catch (e) {
      return `Error searching knowledge base: ${e.message}`;
    }
  }

  return "Unknown tool";
}

module.exports = {
  toolsDefinition,
  executeTool
};
