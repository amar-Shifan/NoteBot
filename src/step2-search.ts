import { client, vectorStore } from "./lib/vectorStore.js";

const question = process.argv[2] ?? "How do I keep a user logged in?";

try {
  // Embed the question and find the 3 chunks closest in meaning
  const results = await vectorStore.similaritySearchWithScore(question, 3);

  console.log(`Question: ${question}\n`);
  results.forEach(([doc, score], i) => {
    console.log(`#${i + 1}  score ${score.toFixed(3)}  (${doc.metadata.source}, page ${doc.metadata.page})`);
    console.log(doc.pageContent.slice(0, 200).replace(/\n/g, " "));
    console.log();
  });
} finally {
  await client.close();
}