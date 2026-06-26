const { encoding_for_model } = require('tiktoken');

function calculateTokens(messages, model = "gpt-3.5-turbo") {
  try {
    let enc;
    try {
      enc = encoding_for_model(model);
    } catch {
      enc = encoding_for_model("gpt-3.5-turbo");
    }
    let numTokens = 0;
    
    for (const msg of messages) {
      // base tokens per message
      numTokens += 4;
      
      if (msg.content) {
        numTokens += enc.encode(msg.content).length;
      }
      
      if (msg.role) {
        numTokens += enc.encode(msg.role).length;
      }
      
      if (msg.name) {
        numTokens += enc.encode(msg.name).length;
        // name adds token cost
        numTokens += -1; 
      }
      
      if (msg.tool_calls) {
        for (const call of msg.tool_calls) {
          if (call.function.name) numTokens += enc.encode(call.function.name).length;
          if (call.function.arguments) numTokens += enc.encode(call.function.arguments).length;
        }
      }
    }
    numTokens += 3; // every reply is primed with <|start|>assistant<|message|>
    
    enc.free();
    return numTokens;
  } catch (e) {
    console.error("Token calculation error", e);
    return 0;
  }
}

module.exports = {
  calculateTokens
};
