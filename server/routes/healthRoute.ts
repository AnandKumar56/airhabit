import { Router } from "express";
import { formatIstTimestamp } from "../services/ttlCache.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const waqiToken = process.env.WAQI_TOKEN?.trim();

  res.setHeader("Cache-Control", "no-store");
  res.json({
    ok: true,
    geminiConfigured: Boolean(
      geminiKey && geminiKey !== "MY_GEMINI_API_KEY" && geminiKey !== "your_gemini_api_key"
    ),
    waqiConfigured: Boolean(
      waqiToken && waqiToken !== "MY_WAQI_TOKEN" && waqiToken !== "optional_waqi_cpcb_token"
    ),
    timestampIst: formatIstTimestamp(),
  });
});
