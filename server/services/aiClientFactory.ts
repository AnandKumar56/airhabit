/**
 * @fileoverview Shared singleton factory for server-side Google GenAI SDK instances
 * with API-key validation and bounded HTTP timeouts.
 */

import { GoogleGenAI } from "@google/genai";
import { API_LIMITS } from "../../src/constants/airQuality.js";

let sharedClient: GoogleGenAI | null = null;
let lastConfiguredKey = "";

const PLACEHOLDER_KEYS = new Set(["MY_GEMINI_API_KEY", "your_gemini_api_key"]);

/**
 * Returns a configured server-side Gemini client using validated environment credentials.
 *
 * @throws Error when GEMINI_API_KEY is unset or contains a template placeholder.
 */
export function getSharedGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  if (!apiKey || PLACEHOLDER_KEYS.has(apiKey)) {
    throw new Error("GEMINI_UNCONFIGURED");
  }
  if (!sharedClient || apiKey !== lastConfiguredKey) {
    lastConfiguredKey = apiKey;
    sharedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: API_LIMITS.geminiTimeoutMs,
        headers: { "User-Agent": "airhabit-server" },
      },
    });
  }
  return sharedClient;
}
