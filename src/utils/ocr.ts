import { File } from "expo-file-system";
import { fetch } from "expo/fetch";

const API_URL = "https://country-capricorn-cinch.ngrok-free.dev";

// Individual recognized text with its image coordinates
export type OCRBlock = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

// Complete OCR response
export type OCRResult = {
  text: string;
  blocks: OCRBlock[];
};

// Check that a block contains valid coordinate data
function isValidOCRBlock(value: unknown): value is OCRBlock {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const block = value as Record<string, unknown>;

  return (
    typeof block.text === "string" &&
    typeof block.x === "number" &&
    Number.isFinite(block.x) &&
    typeof block.y === "number" &&
    Number.isFinite(block.y) &&
    typeof block.width === "number" &&
    Number.isFinite(block.width) &&
    typeof block.height === "number" &&
    Number.isFinite(block.height)
  );
}

export async function scanReceipt(imageUri: string): Promise<OCRResult> {
  // Convert selected image into an uploadable file
  const file = new File(imageUri);

  const formData = new FormData();
  formData.append("receipt", file);

  // Send receipt image to your existing backend
  const response = await fetch(`${API_URL}/api/ocr`, {
    method: "POST",
    body: formData,
  });

  // Handle backend errors
  if (!response.ok) {
    const details = await response.text();

    console.error("OCR server response:", response.status, details);

    throw new Error(`OCR request failed: (${response.status}).`);
  }

  // Read response from backend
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
  };

  // Validate detected OCR blocks
  const blocks = Array.isArray(data.blocks)
    ? data.blocks.filter(isValidOCRBlock)
    : [];

  console.log("OCR text:", data.text);
  console.log("OCR blocks:", blocks.length);

  return {
    text: data.text,
    blocks,
  };
}
