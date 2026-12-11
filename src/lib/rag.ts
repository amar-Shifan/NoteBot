import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { splitPdf } from "./loadPdf.js";
import { collection, vectorStore } from "./vectorStore.js";

const llm = new ChatGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash",
  temperature: 0,
});

const prompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are NoteBot, a study helper.
Answer the question using ONLY the context below.
If the answer is not in the context, say "I couldn't find that in your notes."
Keep it short and simple. After each fact, cite its source like [notes.pdf, page 3].

Context:
{context}`,
  ],
  ["human", "{question}"],
]);

// INGEST: PDF bytes -> chunks -> embeddings -> MongoDB
export async function ingestPdf(data: Buffer, fileName: string) {
  const chunks = await splitPdf(data, fileName);
  await collection.deleteMany({ source: fileName }); // replace old copy
  await vectorStore.addDocuments(chunks);
  return { fileName, chunks: chunks.length };
}

// LIST: one row per uploaded file, with its chunk count
export async function listDocuments() {
  return collection
    .aggregate<{ source: string; chunks: number }>([
      { $group: { _id: "$source", chunks: { $sum: 1 } } },
      { $project: { _id: 0, source: "$_id", chunks: 1 } },
      { $sort: { source: 1 } },
    ])
    .toArray();
}

export async function deleteDocument(fileName: string) {
  const { deletedCount } = await collection.deleteMany({ source: fileName });
  return deletedCount;
}

export type Source = { source: string; page: number };

// ASK: retrieve -> augment -> generate, yielding the answer piece by piece
export async function* askStream(question: string, source?: string) {
  const filter = source ? { preFilter: { source: { $eq: source } } } : undefined;
  const docs = await vectorStore.similaritySearch(question, 4, filter);

  const sources: Source[] = docs.map((d) => ({
    source: d.metadata.source as string,
    page: d.metadata.page as number,
  }));
  yield { type: "sources" as const, sources };

  const context = docs
    .map((doc) => `[${doc.metadata.source}, page ${doc.metadata.page}]\n${doc.pageContent}`)
    .join("\n\n---\n\n");

  const stream = await prompt.pipe(llm).stream({ context, question });
  for await (const chunk of stream) {
    if (typeof chunk.content === "string" && chunk.content) {
      yield { type: "token" as const, text: chunk.content };
    }
  }
}
