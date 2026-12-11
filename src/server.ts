import "dotenv/config";
import express from "express";
import multer from "multer";
import { client } from "./lib/vectorStore.js";
import { askStream, deleteDocument, ingestPdf, listDocuments } from "./lib/rag.js";

const app = express();
app.use(express.json());

// Keep uploads in memory (no temp files), max 10 MB, PDFs only
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype === "application/pdf"),
});

// POST /api/upload  (form-data field "file")
app.post("/api/upload", upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "Send one PDF in the 'file' field" });
    return;
  }
  const result = await ingestPdf(req.file.buffer, req.file.originalname);
  res.status(201).json(result);
});

// GET /api/documents
app.get("/api/documents", async (_req, res) => {
  res.json(await listDocuments());
});

// DELETE /api/documents/:name
app.delete("/api/documents/:name", async (req, res) => {
  const deleted = await deleteDocument(req.params.name);
  res.json({ deleted });
});

// POST /api/ask  { question, source? }  -> Server-Sent Events stream
app.post("/api/ask", async (req, res) => {
  const { question, source } = req.body as { question?: string; source?: string };
  if (!question?.trim()) {
    res.status(400).json({ error: "question is required" });
    return;
  }

  // These headers tell the browser: keep the connection open, data is coming in pieces
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  const send = (event: object) => res.write(`data: ${JSON.stringify(event)}\n\n`);

  try {
    for await (const event of askStream(question, source)) send(event);
    send({ type: "done" });
  } catch (err) {
    send({ type: "error", message: (err as Error).message });
  } finally {
    res.end();
  }
});

// Any error in a route ends up here (Express 5 catches async errors for us)
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

const PORT = Number(process.env.PORT ?? 4000);
await client.connect();
app.listen(PORT, () => console.log(`NoteBot API on http://localhost:${PORT}`));
