import { ModelsBook } from "wso-api-client/lib/services/types";

export type BoardBook = ModelsBook;

export const BOARD_INTENTS: Record<string, readonly string[]> = {
  exchange: ["selling", "looking", "trading"],
  lostAndFound: ["lost", "found"],
};

export const BOARD_INTENT_LABELS: Record<string, string> = {
  selling: "Selling",
  looking: "Looking for",
  trading: "Trading",
  lost: "Lost an item",
  found: "Found an item",
};

export const BOARD_INTENT_TAGS: Record<string, string> = {
  ...BOARD_INTENT_LABELS,
  lost: "Lost",
  found: "Found",
};

export const intentsForType = (apiType?: string): readonly string[] =>
  BOARD_INTENTS[apiType ?? ""] ?? [];

export const isBoardIntent = (apiType?: string, value?: string | null) =>
  Boolean(value) && intentsForType(apiType).includes(value ?? "");

export const BOOK_CONDITIONS = [
  "NEW",
  "LIKE_NEW",
  "VERY_GOOD",
  "GOOD",
  "FAIR",
  "POOR",
] as const;

export const BOOK_CONDITION_LABELS: Record<string, string> = {
  NEW: "New",
  LIKE_NEW: "Like new",
  VERY_GOOD: "Very good",
  GOOD: "Good",
  FAIR: "Fair",
  POOR: "Poor",
};

export const bookListingsPath = (bookID: number) =>
  `/bulletin?types=exchange&book=${bookID}`;
