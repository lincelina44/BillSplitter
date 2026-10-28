import type { Receipt, ReceiptItem } from "@/types/receipts";
import type { OCRBlock } from "@/utils/ocr";

export type ParsedReceipt = Receipt & {
  detectedSubtotal: boolean;
  detectedTotal: boolean;
};

// Read coordinates passed through navigation
export function readOCRBlocks(json?: string): OCRBlock[] {
  if (!json) return [];

  try {
    const data: unknown = JSON.parse(json);

    if (!Array.isArray(data)) return [];

    return data.filter((block): block is OCRBlock => {
      if (typeof block !== "object" || block === null) {
        return false;
      }

      const b = block as Record<string, unknown>;

      return (
        typeof b.text === "string" &&
        ["x", "y", "width", "height"].every(
          (key) => typeof b[key] === "number" && Number.isFinite(b[key]),
        )
      );
    });
  } catch {
    return [];
  }
}

// Reconstruct rows using OCR coordinates
export function reconstructReceiptRows(blocks: OCRBlock[]): string[] {
  const sorted = blocks
    .filter(
      (b) =>
        b.text.trim() && b.width > 0 && b.height > 0 && !b.text.includes("\n"),
    )
    .sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2));

  const rows: OCRBlock[][] = [];

  for (const block of sorted) {
    const center = block.y + block.height / 2;
    let closest: OCRBlock[] | null = null;
    let minDistance = Infinity;

    for (const row of rows) {
      const rowCenter =
        row.reduce((sum, b) => sum + b.y + b.height / 2, 0) / row.length;

      const avgHeight = row.reduce((sum, b) => sum + b.height, 0) / row.length;

      const distance = Math.abs(center - rowCenter);
      const tolerance = Math.min(block.height, avgHeight) * 0.5;

      if (distance <= tolerance && distance < minDistance) {
        closest = row;
        minDistance = distance;
      }
    }

    if (closest) {
      closest.push(block);
    } else {
      rows.push([block]);
    }
  }

  return rows
    .sort(
      (a, b) =>
        a.reduce((sum, x) => sum + x.y, 0) / a.length -
        b.reduce((sum, x) => sum + x.y, 0) / b.length,
    )
    .map((row) =>
      row
        .sort((a, b) => a.x - b.x)
        .map((b) => b.text.trim())
        .join(" ")
        .trim(),
    );
}

// Extract a price at the end of a line
function extractPrice(line: string) {
  const match = line.match(/(?:^|[\s$])(-?\d{1,6}[.,]\d{2})\s*$/);

  if (!match) return null;

  const amount = Number(match[1].replace(",", "."));

  if (!Number.isFinite(amount)) return null;

  return {
    amount: Math.abs(amount),
    index: (match.index ?? 0) + match[0].indexOf(match[1]),
  };
}

// Check if line only contains a price
function isPriceOnly(line: string): boolean {
  return /^\$?\s*-?\d{1,6}[.,]\d{2}\s*$/.test(line.trim());
}

// Identify receipt totals
function getSummaryType(line: string) {
  const text = line.trim();

  if (/^sub[\s-]?total\b/i.test(text)) return "subtotal";
  if (/^(sales tax|tax)\b/i.test(text)) return "tax";
  if (/^(tip|gratuity)\b/i.test(text)) return "tip";

  if (
    /^(grand total|total|balance(?: due)?|amount (?:due|paid))\b/i.test(text)
  ) {
    return "total";
  }

  if (/^(change|discount|service charge)\b/i.test(text)) {
    return "other";
  }

  return null;
}

// Ignore dates, payment information and headers
function isMetadata(line: string): boolean {
  const text = line.trim();

  return (
    /^(cash receipt|receipt|invoice|date|time|order|table|server|tel|phone|address|transaction|thank you|payment method|cash|visa|mastercard|credit|debit)\b/i.test(
      text,
    ) ||
    /^(?:[01]?\d|2[0-3]):[0-5]\d(?:\s*[AP]M)?$/i.test(text) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(text) ||
    /^[-=_*]{3,}$/.test(text)
  );
}

// Convert OCR text into a Receipt
export function parseReceiptText(text: string): ParsedReceipt {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const items: ReceiptItem[] = [];

  let tax = 0;
  let tip = 0;
  let detectedSubtotal: number | null = null;
  let detectedTotal: number | null = null;

  function addItem(name: string, price: number) {
    const cleanName = name
      .replace(/^[\s•*#-]+/, "")
      .replace(/[\s:=-]+$/, "")
      .trim();

    if (!cleanName || !/[a-zA-Z]/.test(cleanName)) {
      return;
    }

    if (getSummaryType(cleanName)) return;
    if (isMetadata(cleanName)) return;

    items.push({
      id: `item-${items.length + 1}`,
      name: cleanName,
      price,
      quantity: 1,
    });
  }

  function saveSummary(line: string, amount: number) {
    const type = getSummaryType(line);

    switch (type) {
      case "subtotal":
        detectedSubtotal = amount;
        break;

      case "tax":
        tax = amount;
        break;

      case "tip":
        tip = amount;
        break;

      case "total":
        if (detectedTotal === null || /^(grand total|total)\b/i.test(line)) {
          detectedTotal = amount;
        }
        break;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const price = extractPrice(line);

    const nextLine = lines[i + 1] ?? "";
    const nextPrice = extractPrice(nextLine);

    const nextIsPriceOnly = isPriceOnly(nextLine) && nextPrice !== null;

    // Handle subtotal, tax, tip and total
    if (getSummaryType(line)) {
      if (price) {
        saveSummary(line, price.amount);
      } else if (nextIsPriceOnly && nextPrice) {
        saveSummary(line, nextPrice.amount);
        i++;
      }

      continue;
    }

    if (isMetadata(line)) continue;

    // Example: Burger 12.99
    if (price) {
      const name = line.slice(0, price.index).trim();

      if (name) addItem(name, price.amount);

      continue;
    }

    // Example: Burger on one line, 12.99 on next
    if (nextIsPriceOnly && nextPrice && /[a-zA-Z]/.test(line)) {
      addItem(line, nextPrice.amount);
      i++;
    }
  }

  const itemSum = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  const subtotal = detectedSubtotal ?? itemSum;
  const total = detectedTotal ?? subtotal + tax + tip;

  return {
    restaurant: "Unknown Restaurant",
    items,
    subtotal,
    tax,
    tip,
    total,
    detectedSubtotal: detectedSubtotal !== null,
    detectedTotal: detectedTotal !== null,
  };
}
