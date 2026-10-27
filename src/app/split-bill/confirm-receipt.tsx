import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ------------------------------------
// TYPES
// ------------------------------------

type OCRBlock = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type ReceiptItem = {
  id: string;
  name: string;
  price: number;
};

type ParsedReceipt = {
  restaurant: string;
  items: ReceiptItem[];
  tax: number;
  tip: number;
  subtotal: number;
  total: number;
  detectedSubtotal: boolean;
  detectedTotal: boolean;
};

// ------------------------------------
// STEP 1: VALIDATE OCR BLOCKS
// ------------------------------------

function isOCRBlock(value: unknown): value is OCRBlock {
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

function readOCRBlocks(json?: string): OCRBlock[] {
  if (!json) return [];

  try {
    const parsed: unknown = JSON.parse(json);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(isOCRBlock);
  } catch (error) {
    console.warn("Could not read OCR blocks:", error);
    return [];
  }
}

// ------------------------------------
// STEP 2: RECONSTRUCT RECEIPT ROWS
// ------------------------------------

function reconstructReceiptRows(blocks: OCRBlock[]): string[] {
  if (blocks.length === 0) return [];

  const validBlocks = blocks.filter(
    (block) =>
      block.text.trim().length > 0 && block.height > 0 && block.width > 0,
  );

  // Handle OCR blocks that already contain multiple lines.
  // Actual word-level bounding boxes are preferred.
  const singleLineBlocks = validBlocks.filter(
    (block) => !block.text.includes("\n"),
  );

  if (singleLineBlocks.length === 0) return [];

  // Sort from top to bottom
  const sorted = [...singleLineBlocks].sort(
    (a, b) => a.y + a.height / 2 - (b.y + b.height / 2),
  );

  const rows: OCRBlock[][] = [];

  for (const block of sorted) {
    const centerY = block.y + block.height / 2;

    let closestRow: OCRBlock[] | null = null;
    let smallestDistance = Infinity;

    for (const row of rows) {
      const rowCenter =
        row.reduce((sum, item) => sum + item.y + item.height / 2, 0) /
        row.length;

      const avgHeight =
        row.reduce((sum, item) => sum + item.height, 0) / row.length;

      const distance = Math.abs(centerY - rowCenter);

      // Text at similar vertical positions
      // belongs to the same receipt row.
      const tolerance = Math.min(block.height, avgHeight) * 0.5;

      if (distance <= tolerance && distance < smallestDistance) {
        closestRow = row;
        smallestDistance = distance;
      }
    }

    if (closestRow) {
      closestRow.push(block);
    } else {
      rows.push([block]);
    }
  }

  // Sort rows by vertical position
  rows.sort((a, b) => {
    const avgA = a.reduce((sum, item) => sum + item.y, 0) / a.length;

    const avgB = b.reduce((sum, item) => sum + item.y, 0) / b.length;

    return avgA - avgB;
  });

  // Sort text within each row left to right
  return rows.map((row) =>
    [...row]
      .sort((a, b) => a.x - b.x)
      .map((block) => block.text.trim())
      .join(" ")
      .trim(),
  );
}

// ------------------------------------
// STEP 3: PRICE EXTRACTION
// ------------------------------------

function extractPrice(line: string) {
  // Supports:
  // Burger 12.99
  // Burger $12.99
  // Burger 12,99
  // 12.99
  //
  // Does not treat 10:35 as money.

  const match = line.match(/(?:^|[\s$])(-?\d{1,6}[.,]\d{2})\s*$/);

  if (!match) return null;

  const amount = Number(match[1].replace(",", "."));

  if (!Number.isFinite(amount)) return null;

  return {
    amount: Math.abs(amount),
    index: (match.index ?? 0) + match[0].indexOf(match[1]),
  };
}

function isPriceOnly(line: string): boolean {
  return /^\$?\s*-?\d{1,6}[.,]\d{2}\s*$/.test(line.trim());
}

// ------------------------------------
// STEP 4: IDENTIFY RECEIPT LINES
// ------------------------------------

function isSummaryLine(line: string): boolean {
  return /^(?:sub[\s-]?total|sales tax|tax|tip|gratuity|grand total|total|balance(?: due)?|amount (?:due|paid)|change|discount|service charge)\b/i.test(
    line.trim(),
  );
}

function getSummaryType(
  line: string,
): "subtotal" | "tax" | "tip" | "total" | "other" {
  const value = line.trim();

  if (/^sub[\s-]?total\b/i.test(value)) {
    return "subtotal";
  }

  if (/^(sales tax|tax)\b/i.test(value)) {
    return "tax";
  }

  if (/^(tip|gratuity)\b/i.test(value)) {
    return "tip";
  }

  if (
    /^(grand total|total|balance(?: due)?|amount due|amount paid)\b/i.test(
      value,
    )
  ) {
    return "total";
  }

  return "other";
}

function isMetadata(line: string): boolean {
  const value = line.trim();

  return (
    /^(cash receipt|receipt|invoice|date|time|order|table|server|tel|phone|address|transaction|thank you|payment method|cash|visa|mastercard|credit|debit)\b/i.test(
      value,
    ) ||
    /^(?:[01]?\d|2[0-3]):[0-5]\d(?:\s*[AP]M)?$/i.test(value) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(value) ||
    /^[-=_*]{3,}$/.test(value)
  );
}

// ------------------------------------
// STEP 5: PARSE RECEIPT
// ------------------------------------

function parseReceiptText(text: string): ParsedReceipt {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  // Avoid guessing that the first purchased
  // item is the restaurant name.
  const restaurant = "Unknown Restaurant";

  let tax = 0;
  let tip = 0;
  let detectedSubtotal: number | null = null;
  let detectedTotal: number | null = null;

  const items: ReceiptItem[] = [];

  function addItem(name: string, price: number) {
    const cleanName = name
      .replace(/^[\s•*#-]+/, "")
      .replace(/[\s:=-]+$/, "")
      .trim();

    if (!cleanName) return;
    if (!/[a-zA-Z]/.test(cleanName)) return;
    if (isSummaryLine(cleanName)) return;
    if (isMetadata(cleanName)) return;

    items.push({
      id: `item-${items.length + 1}`,
      name: cleanName,
      price,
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
        // Prefer explicit Total over Balance
        if (detectedTotal === null || /^(grand total|total)\b/i.test(line)) {
          detectedTotal = amount;
        }
        break;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const currentPrice = extractPrice(line);

    const nextLine = lines[i + 1] ?? "";
    const nextPrice = extractPrice(nextLine);

    const nextIsPriceOnly = isPriceOnly(nextLine) && nextPrice !== null;

    // Handle receipt summary values
    if (isSummaryLine(line)) {
      if (currentPrice !== null) {
        saveSummary(line, currentPrice.amount);
      } else if (nextIsPriceOnly && nextPrice !== null) {
        saveSummary(line, nextPrice.amount);
        i++;
      }

      continue;
    }

    // Ignore headers, dates and other metadata
    if (isMetadata(line)) continue;

    // Case 1:
    // Burger 12.99
    if (currentPrice !== null) {
      const name = line.slice(0, currentPrice.index).trim();

      if (name) {
        addItem(name, currentPrice.amount);
      }

      continue;
    }

    // Case 2:
    // Burger
    // 12.99
    if (nextIsPriceOnly && nextPrice !== null && /[a-zA-Z]/.test(line)) {
      addItem(line, nextPrice.amount);
      i++;
    }
  }

  const itemSum = items.reduce((sum, item) => sum + item.price, 0);

  const subtotal = detectedSubtotal ?? itemSum;

  const total = detectedTotal ?? subtotal + tax + tip;

  return {
    restaurant,
    items,
    tax,
    tip,
    subtotal,
    total,
    detectedSubtotal: detectedSubtotal !== null,
    detectedTotal: detectedTotal !== null,
  };
}

// ------------------------------------
// STEP 6: CONFIRMATION SCREEN
// ------------------------------------

export default function ConfirmReceiptScreen() {
  const params = useLocalSearchParams<{
    imageUri?: string;
    receiptText?: string;
    ocrBlocks?: string;
  }>();

  const image = params.imageUri ?? "";
  const rawText = params.receiptText ?? "";
  const blocksJson = params.ocrBlocks ?? "";

  // Read coordinates from navigation
  const blocks = useMemo(() => readOCRBlocks(blocksJson), [blocksJson]);

  // Reconstruct the original receipt rows
  const reconstructedRows = useMemo(
    () => reconstructReceiptRows(blocks),
    [blocks],
  );

  // Use coordinates when available.
  // Fall back to the original OCR text.
  const reconstructedText =
    reconstructedRows.length > 0 ? reconstructedRows.join("\n") : rawText;

  // Parse the receipt
  const receipt = useMemo(
    () => parseReceiptText(reconstructedText),
    [reconstructedText],
  );

  // Calculate item totals
  const itemSum = receipt.items.reduce((sum, item) => sum + item.price, 0);

  // Validate subtotal against recognized items.
  // One cent tolerance for rounding.
  const subtotalMismatch =
    receipt.detectedSubtotal && Math.abs(itemSum - receipt.subtotal) > 0.01;

  const money = (amount: number) => `$${amount.toFixed(2)}`;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Confirm Receipt</Text>

        {/* Receipt image */}
        {image ? (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: image }}
              style={styles.receiptImage}
              resizeMode="contain"
            />
          </View>
        ) : (
          <Text style={styles.notice}>No receipt photo received.</Text>
        )}

        {!rawText.trim() ? (
          <Text style={styles.notice}>No text was received from OCR.</Text>
        ) : null}

        {/* Restaurant */}
        <Text style={styles.restaurant}>{receipt.restaurant}</Text>

        {/* OCR mode */}
        <View style={styles.statusBox}>
          <Text style={styles.statusText}>
            {blocks.length > 0
              ? `Layout OCR: ${blocks.length} text blocks`
              : "Text-only OCR: no coordinates available"}
          </Text>
        </View>

        <View style={styles.line} />

        {/* Items */}
        <Text style={styles.sectionTitle}>Items ({receipt.items.length})</Text>

        {receipt.items.length > 0 ? (
          receipt.items.map((item) => (
            <View style={styles.row} key={item.id}>
              <Text style={styles.itemName}>{item.name}</Text>

              <Text style={styles.itemPrice}>{money(item.price)}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.notice}>
            No items were recognized. Check the OCR text below.
          </Text>
        )}

        {/* Subtotal validation */}
        {subtotalMismatch && (
          <View style={styles.warningBox}>
            <Text style={styles.warningTitle}>Subtotal mismatch</Text>

            <Text style={styles.warningText}>
              Recognized items add up to {money(itemSum)}, but the receipt
              subtotal is {money(receipt.subtotal)}.
            </Text>

            <Text style={styles.warningText}>
              Check the recognized items before splitting the bill.
            </Text>
          </View>
        )}

        {/* Summary */}
        <View style={styles.summary}>
          <View style={styles.row}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{money(receipt.subtotal)}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.summaryLabel}>Tax</Text>
            <Text style={styles.summaryValue}>{money(receipt.tax)}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.summaryLabel}>Tip</Text>
            <Text style={styles.summaryValue}>{money(receipt.tip)}</Text>
          </View>
        </View>

        <View style={styles.line} />

        {/* Total */}
        <View style={styles.totalRow}>
          <Text style={styles.totalText}>Total</Text>

          <Text style={styles.totalText}>{money(receipt.total)}</Text>
        </View>

        {/* Reconstructed OCR */}
        <Text style={styles.sectionTitle}>Reconstructed Receipt</Text>

        <Text style={styles.rawText}>
          {reconstructedText || "No reconstructed text available."}
        </Text>

        {/* Original OCR */}
        <Text style={styles.sectionTitle}>Raw OCR Text</Text>

        <Text style={styles.rawText}>{rawText || "No OCR text received."}</Text>

        {/* Buttons */}
        <View style={styles.buttons}>
          <Pressable style={styles.editButton} onPress={() => router.back()}>
            <Text style={styles.editButtonText}>Back</Text>
          </Pressable>

          <Pressable
            style={[
              styles.confirmButton,
              receipt.items.length === 0 && styles.disabledButton,
            ]}
            disabled={receipt.items.length === 0}
            onPress={() => {
              router.push("/split-bill/eaters");
            }}
          >
            <Text style={styles.confirmButtonText}>Confirm</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ------------------------------------
// STYLES
// ------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F9FF",
  },

  content: {
    padding: 25,
    paddingBottom: 50,
  },

  title: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#1769AA",
    marginBottom: 20,
  },

  imageContainer: {
    height: 280,
    backgroundColor: "#E7F0FC",
    borderRadius: 14,
    marginBottom: 20,
    overflow: "hidden",
  },

  receiptImage: {
    width: "100%",
    height: "100%",
  },

  restaurant: {
    fontSize: 17,
    color: "#526477",
    marginBottom: 15,
  },

  statusBox: {
    backgroundColor: "#E7F0FC",
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },

  statusText: {
    color: "#1769AA",
    fontSize: 13,
  },

  notice: {
    color: "#B45309",
    marginBottom: 15,
    lineHeight: 22,
  },

  line: {
    height: 1,
    backgroundColor: "#D5E3F5",
    marginVertical: 15,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1769AA",
    marginTop: 15,
    marginBottom: 15,
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },

  itemName: {
    flex: 1,
    fontSize: 17,
    color: "#24364B",
  },

  itemPrice: {
    fontSize: 17,
    color: "#24364B",
    fontWeight: "500",
  },

  summary: {
    marginTop: 20,
  },

  summaryLabel: {
    fontSize: 16,
    color: "#526477",
  },

  summaryValue: {
    fontSize: 16,
    color: "#24364B",
    fontWeight: "500",
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  totalText: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1769AA",
  },

  rawText: {
    fontSize: 14,
    lineHeight: 21,
    color: "#526477",
    backgroundColor: "#E7F0FC",
    padding: 12,
    borderRadius: 10,
  },

  warningBox: {
    backgroundColor: "#FFF4DB",
    borderRadius: 10,
    padding: 15,
    marginTop: 15,
  },

  warningTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#92400E",
    marginBottom: 8,
  },

  warningText: {
    color: "#92400E",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 5,
  },

  buttons: {
    flexDirection: "row",
    gap: 15,
    marginTop: 35,
  },

  editButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#087AF5",
    borderRadius: 10,
    padding: 15,
    alignItems: "center",
  },

  editButtonText: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#087AF5",
  },

  confirmButton: {
    flex: 1,
    backgroundColor: "#087AF5",
    borderRadius: 10,
    padding: 15,
    alignItems: "center",
  },

  confirmButtonText: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#FFFFFF",
  },

  disabledButton: {
    opacity: 0.5,
  },
});
