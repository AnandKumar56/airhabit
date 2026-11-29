/**
 * @fileoverview Structured Gemini JSON response schema and output Zod validation rules.
 */

import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import type { LocaleCode } from "../../src/types/household.js";

/** Strict runtime validation schema for structured Gemini AI action plans. */
export const AiPlanPayloadSchema = z.object({
  executiveSummary: z.string().min(10).max(800),
  inversionExplanation: z.string().min(10).max(600),
  routineBlocks: z
    .array(
      z.object({
        slot: z.enum(["morning", "midday_ventilation", "evening_commute", "night_seal"]),
        timeRangeIst: z.string().min(3).max(40),
        headline: z.string().min(3).max(160),
        steps: z.array(z.string().min(3).max(320)).min(1).max(5),
        whyItMatters: z.string().min(5).max(320),
      })
    )
    .min(4)
    .max(6),
  memberGuidance: z
    .array(
      z.object({
        memberId: z.string().min(1).max(40),
        tailoredAdvice: z.string().min(5).max(360),
        precautionReason: z.string().min(5).max(360),
      })
    )
    .min(1)
    .max(8),
  indoorHacks: z.object({
    zeroCost: z
      .array(
        z.object({
          title: z.string().min(3).max(120),
          action: z.string().min(5).max(320),
          impactWhy: z.string().min(5).max(320),
        })
      )
      .min(2)
      .max(4),
    diyHepaSteps: z.array(z.string().min(5).max(300)).min(3).max(6),
    purifierScheduleTip: z.string().min(5).max(360),
  }),
  sustainableSwapJustification: z.string().min(8).max(420),
});

/** Localized natural-language names passed to system instructions. */
export const LOCALE_LANGUAGE_NAME: Record<LocaleCode, string> = {
  en: "English (India)",
  hi: "Hindi in Devanagari script (simple everyday Hindi for urban Indian families)",
  bn: "Bengali in Bengali script (simple everyday Bengali for urban Indian families)",
};

/** Vertex/Gemini structured output schema enforced on plan synthesis and translation. */
export const ACTION_PLAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: [
    "executiveSummary",
    "inversionExplanation",
    "routineBlocks",
    "memberGuidance",
    "indoorHacks",
    "sustainableSwapJustification",
  ],
  properties: {
    executiveSummary: { type: Type.STRING },
    inversionExplanation: { type: Type.STRING },
    routineBlocks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["slot", "timeRangeIst", "headline", "steps", "whyItMatters"],
        properties: {
          slot: {
            type: Type.STRING,
            enum: ["morning", "midday_ventilation", "evening_commute", "night_seal"],
          },
          timeRangeIst: { type: Type.STRING },
          headline: { type: Type.STRING },
          steps: { type: Type.ARRAY, items: { type: Type.STRING } },
          whyItMatters: { type: Type.STRING },
        },
      },
    },
    memberGuidance: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["memberId", "tailoredAdvice", "precautionReason"],
        properties: {
          memberId: { type: Type.STRING },
          tailoredAdvice: { type: Type.STRING },
          precautionReason: { type: Type.STRING },
        },
      },
    },
    indoorHacks: {
      type: Type.OBJECT,
      required: ["zeroCost", "diyHepaSteps", "purifierScheduleTip"],
      properties: {
        zeroCost: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ["title", "action", "impactWhy"],
            properties: {
              title: { type: Type.STRING },
              action: { type: Type.STRING },
              impactWhy: { type: Type.STRING },
            },
          },
        },
        diyHepaSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
        purifierScheduleTip: { type: Type.STRING },
      },
    },
    sustainableSwapJustification: { type: Type.STRING },
  },
};
