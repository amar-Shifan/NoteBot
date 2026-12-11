import "dotenv/config";
import { MongoClient } from "mongodb";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { MongoDBAtlasVectorSearch } from "@langchain/mongodb";

export const DIMENSIONS = 768;
export const INDEX_NAME = "vector_index";

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing in .env");
if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is missing in .env");

// 1. The connection to MongoDB Atlas
export const client = new MongoClient(process.env.MONGODB_URI);
export const collection = client.db("notebot").collection("chunks");

// 2. The model that turns text into a list of 768 numbers
export const embeddings = new GoogleGenerativeAIEmbeddings({
  apiKey: process.env.GEMINI_API_KEY,
  model: "gemini-embedding-001",
  outputDimensionality: DIMENSIONS,
});

// 3. LangChain's helper that saves and searches vectors in that collection
export const vectorStore = new MongoDBAtlasVectorSearch(embeddings, {
  collection,
  indexName: INDEX_NAME,
  textKey: "text", // field that holds the chunk text
  embeddingKey: "embedding", // field that holds the numbers
});