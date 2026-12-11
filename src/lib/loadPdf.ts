import { PDFParse } from "pdf-parse";
import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

// Read a PDF (as bytes) and cut it into chunks
export async function splitPdf(data: Buffer, fileName: string): Promise<Document[]> {
  const parser = new PDFParse({ data });
  const result = await parser.getText();
  await parser.destroy();

  const pages = result.pages.map(
    (page) =>
      new Document({
        pageContent: page.text,
        metadata: { source: fileName, page: page.num },
      }),
  );

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 800,
    chunkOverlap: 100,
  });
  return splitter.splitDocuments(pages);
}
