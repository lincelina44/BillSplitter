import type { Receipt } from "@/types/receipts";
import { File } from "expo-file-system";
import { fetch } from "expo/fetch";
import { supabase } from "../../lib/supabase";

const API_URL = process.env.EXPO_PUBLIC_OCR_API_URL;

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
  if (!API_URL) throw new Error("OCR server URL is not configured.");
  const endpoint = new URL(API_URL);
  if (
    endpoint.protocol !== "https:" ||
    endpoint.username ||
    endpoint.password
  ) {
    throw new Error("OCR requires a trusted HTTPS server.");
  }
  const { data: auth, error } = await supabase.auth.getSession();
  if (error || !auth.session?.access_token) {
    throw new Error("Sign in to scan receipts.");
  }
  const file = new File(imageUri);

  const formData = new FormData();
  formData.append("receipt", file);

  const response = await fetch(`${endpoint.origin}/api/ocr`, {
    method: "POST",
    headers: { Authorization: `Bearer ${auth.session.access_token}` },
    redirect: "error",
    body: formData,
  });

  if (!response.ok) {
    console.warn("OCR HTTP status:", response.status);

    if (response.status === 401)
      throw new Error("Sign in again to scan receipts.");

    if (response.status === 429)
      throw new Error("Too many scans. Try again in a minute.");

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

  console.log("OCR blocks:", blocks.length);
  console.log("AI receipt received:", receipt !== null);

  return {
    text: data.text,
    blocks,
    receipt,
  };
}
