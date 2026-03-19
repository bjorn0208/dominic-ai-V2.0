
import Anthropic from "@anthropic-ai/sdk";

async function testModel(anthropic: Anthropic, model: string) {
  console.log(`Testing model: ${model}...`);
  try {
    const response = await anthropic.messages.create({
      model: model,
      max_tokens: 10,
      messages: [{ role: "user", content: "Hello" }],
    });
    console.log(`SUCCESS for ${model}!`);
    return true;
  } catch (error: any) {
    console.error(`FAILURE for ${model}!`);
    console.error("Status:", error.status);
    console.error("Type:", error.type);
    console.error("Message:", error.message);
    return false;
  }
}

async function test() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("ANTHROPIC_API_KEY is not set");
    return;
  }

  console.log("Testing with key prefix:", apiKey.substring(0, 10));
  const anthropic = new Anthropic({ apiKey });

  const models = [
    "claude-3-5-sonnet-20240620",
    "claude-3-5-sonnet-20241022",
    "claude-3-haiku-20240307",
    "claude-3-opus-20240229",
    "claude-3-sonnet-20240229"
  ];

  for (const model of models) {
    await testModel(anthropic, model);
    console.log("-------------------");
  }
}

test();
