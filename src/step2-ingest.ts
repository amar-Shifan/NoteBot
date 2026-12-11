import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { splitPdf } from "./lib/loadPdf.js";
import { client, collection, vectorStore, DIMENSIONS, INDEX_NAME } from "./lib/vectorStore.js";

const filePath = process.argv[2] ?? "notes.pdf";

try {
  // 1. Chunk the PDF (step 1)
  const chunks = await splitPdf(await readFile(filePath), basename(filePath));
  console.log(`Split into ${chunks.length} chunks`);

  // 2. Remove old chunks of this file, so running twice doesn't make duplicates
  const source = chunks[0]?.metadata.source;
  const { deletedCount } = await collection.deleteMany({ source });
  console.log(`Deleted ${deletedCount} old chunks of ${source}`);

  // 3. Embed every chunk with Gemini and save it in MongoDB
  await vectorStore.addDocuments(chunks);
  console.log(`Saved ${chunks.length} chunks with embeddings`);

  // 4. Create the vector search index (only the first time)
  try {
    const existing = await collection.listSearchIndexes(INDEX_NAME).toArray();
    if (existing.length > 0) {
      console.log(`Index "${INDEX_NAME}" already exists`);
    } else {
      await collection.createSearchIndex({
        name: INDEX_NAME,
        type: "vectorSearch",
        definition: {
          fields: [
            { type: "vector", path: "embedding", numDimensions: DIMENSIONS, similarity: "cosine" },
            { type: "filter", path: "source" },
          ],
        },
      });
      console.log(`Created index "${INDEX_NAME}". Wait about 1 minute before searching.`);
    }
  } catch (err) {
    console.log("Could not create the index from code. Create it in the Atlas website instead.");
    console.log((err as Error).message);
  }
} finally {
  await client.close();
}
