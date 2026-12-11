import "dotenv/config";

// Ask Google which models this API key can use for chat
const res = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${process.env.GEMINI_API_KEY}`,
);
const data = (await res.json()) as {
  models: { name: string; supportedGenerationMethods: string[] }[];
};

data.models
  .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
  .forEach((m) => console.log(m.name.replace("models/", "")));