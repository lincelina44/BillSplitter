import type { Receipt } from "@/types/receipts";
import { File } from "expo-file-system";
import { fetch } from "expo/fetch";

const API_URL = "https://country-capricorn-cinch.ngrok-free.dev";

export type OCRBlock = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type AIReceipt = Receipt & {
  detectedSubtotal: boolean;
  detectedTotal: boolean;
  needsReview?: boolean;
};

export type OCRResult = {
  text: string;
  blocks: OCRBlock[];
  receipt: AIReceipt | null;
};

// Check that an OCR block is valid
function isValidOCRBlock(value: unknown): value is OCRBlock {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const block = value as Record<string, unknown>;

  return (
    typeof block.text === "string" &&
    ["x", "y", "width", "height"].every(
      (key) => typeof block[key] === "number" && Number.isFinite(block[key]),
    )
  );
}

// Send receipt image to OCR backend
export async function scanReceipt(imageUri: string): Promise<OCRResult> {
  const file = new File(imageUri);

  const formData = new FormData();
  formData.append("receipt", file);

  const response = await fetch(`${API_URL}/api/ocr`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const details = await response.text();
    console.error("OCR error:", response.status, details);

    throw new Error(`OCR request failed (${response.status}).`);
  }

  const result: unknown = await response.json();

  if (
    typeof result !== "object" ||
    result === null ||
    !("text" in result) ||
    typeof result.text !== "string"
  ) {
    throw new Error("Invalid OCR response from server.");
  }

  const data = result as {
    text: string;
    blocks?: unknown;
    receipt?: unknown;
  };

  const blocks = Array.isArray(data.blocks)
    ? data.blocks.filter(isValidOCRBlock)
    : [];

  // Basic check for AI receipt data
  const receipt =
    typeof data.receipt === "object" &&
    data.receipt !== null &&
    "items" in data.receipt &&
    Array.isArray(data.receipt.items)
      ? (data.receipt as AIReceipt)
      : null;

  console.log("OCR text:", data.text);
  console.log("OCR blocks:", blocks.length);
  console.log("AI receipt received:", receipt !== null);

  return {
    text: data.text,
    blocks,
    receipt,
  };
}
