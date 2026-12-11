import "dotenv/config";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { client, vectorStore } from "./lib/vectorStore.js";

const question = process.argv[2] ?? "How do I keep a user logged in?";

// 1. The chat model that writes the answer
const llm = new ChatGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash",
  temperature: 0, // 0 = stick to the facts, no creativity
});

// 2. The instructions we give the model every time
const prompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are NoteBot, a study helper.
Answer the question using ONLY the context below.
If the answer is not in the context, say "I couldn't find that in your notes."
Keep it short and simple. After each fact, cite its source like [page 3].

Context:
{context}`,
  ],
  ["human", "{question}"],
]);

try {
  // 3. RETRIEVE: find the 4 chunks closest in meaning to the question
  const docs = await vectorStore.similaritySearch(question, 4);

  // 4. AUGMENT: glue those chunks into one block of text, each labelled with its page
  const context = docs
    .map((doc) => `[page ${doc.metadata.page}]\n${doc.pageContent}`)
    .join("\n\n---\n\n");

  // 5. GENERATE: fill the prompt and stream the answer word by word
  const chain = prompt.pipe(llm);
  const stream = await chain.stream({ context, question });

  console.log(`Question: ${question}\n`);
  for await (const chunk of stream) {
    process.stdout.write(typeof chunk.content === "string" ? chunk.content : "");
  }

  const pages = [...new Set(docs.map((d) => d.metadata.page))];
  console.log(`\n\nSources: ${docs[0]?.metadata.source}, pages ${pages.join(", ")}`);
} finally {
  await client.close();
}