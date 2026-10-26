import { File } from "expo-file-system";
import { fetch } from "expo/fetch";

const API_URL = "https://country-capricorn-cinch.ngrok-free.dev";

export async function scanReceipt(imageUri: string): Promise<string> {
  const file = new File(imageUri);
  const formData = new FormData();

  formData.append("receipt", file);

  const response = await fetch(`${API_URL}/api/ocr`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const details = await response.text();
    console.error("OCR server response:", response.status, details);

    throw new Error(`OCR request failed: (${response.status}).`);
  }

  const result = (await response.json()) as { text: string };
  return result.text;
}
