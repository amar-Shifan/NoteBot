import "dotenv/config";
import { readFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

const filePath = process.argv[2] ?? "notes.pdf";

// 1. Read the PDF and get the text of each page
const parser = new PDFParse({ data: await readFile(filePath) });
const result = await parser.getText();
await parser.destroy();

// 2. Turn each page into a LangChain Document (text + metadata)
const pages = result.pages.map(
  (page) =>
    new Document({
      pageContent: page.text,
      metadata: { source: filePath, page: page.num },
    }),
);
console.log(`Loaded ${pages.length} pages`);

// 3. Cut the pages into small overlapping chunks
const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 800,
  chunkOverlap: 100,
});
const chunks = await splitter.splitDocuments(pages);
console.log(`Split into ${chunks.length} chunks\n`);

// 4. Show the first 3 chunks
chunks.slice(0, 3).forEach((chunk, i) => {
  console.log(`--- Chunk ${i + 1} (page ${chunk.metadata.page}) ---`);
  console.log(chunk.pageContent.slice(0, 200));
  console.log();
});