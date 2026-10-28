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

import type { Receipt } from "@/types/receipts";
import {
  parseReceiptText,
  readOCRBlocks,
  reconstructReceiptRows,
} from "@/utils/receiptParser";

// Format numbers as currency
const money = (amount: number) => `$${amount.toFixed(2)}`;

export default function ConfirmReceiptScreen() {
  const { imageUri, receiptText, ocrBlocks, receiptData } =
    useLocalSearchParams<{
      imageUri?: string;
      receiptText?: string;
      ocrBlocks?: string;
      receiptData?: string;
    }>();

  // Get receipt from manual entry or OCR
  const { receipt, rawText, mismatch } = useMemo(() => {
    // Manual receipt
    if (receiptData) {
      try {
        return {
          receipt: JSON.parse(receiptData) as Receipt,
          rawText: "",
          mismatch: false,
        };
      } catch {
        console.warn("Invalid manual receipt data");
      }
    }

    // Scanned receipt
    const blocks = readOCRBlocks(ocrBlocks);
    const rows = reconstructReceiptRows(blocks);

    const text = rows.length ? rows.join("\n") : (receiptText ?? "");

    const scanned = parseReceiptText(text);

    const itemSum = scanned.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );

    return {
      receipt: scanned,
      rawText: text,
      mismatch:
        scanned.detectedSubtotal && Math.abs(itemSum - scanned.subtotal) > 0.01,
    };
  }, [receiptData, receiptText, ocrBlocks]);

  // Receipt summary rows
  const summary = [
    { label: "Subtotal", amount: receipt.subtotal },
    { label: "Tax", amount: receipt.tax },
    { label: "Tip", amount: receipt.tip },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Confirm Receipt</Text>

        {/* Receipt image */}
        {imageUri && (
          <Image
            source={{ uri: imageUri }}
            style={styles.image}
            resizeMode="contain"
          />
        )}

        {/* Restaurant */}
        <Text style={styles.restaurant}>{receipt.restaurant}</Text>

        {/* Warning */}
        {mismatch && (
          <Text style={styles.warning}>
            Subtotal mismatch! Check the recognized items.
          </Text>
        )}

        {/* Items */}
        <Text style={styles.heading}>Items ({receipt.items.length})</Text>

        {receipt.items.map((item) => (
          <View key={item.id} style={styles.row}>
            <Text style={styles.itemName}>
              {item.quantity > 1 ? `${item.quantity}x ` : ""}
              {item.name}
            </Text>

            <Text style={styles.price}>
              {money(item.price * item.quantity)}
            </Text>
          </View>
        ))}

        {receipt.items.length === 0 && <Text>No items were recognized.</Text>}

        <View style={styles.divider} />

        {/* Summary */}
        {summary.map((entry) => (
          <View key={entry.label} style={styles.row}>
            <Text>{entry.label}</Text>
            <Text>{money(entry.amount)}</Text>
          </View>
        ))}

        <View style={styles.divider} />

        {/* Total */}
        <View style={styles.row}>
          <Text style={styles.total}>Total</Text>
          <Text style={styles.total}>{money(receipt.total)}</Text>
        </View>

        {/* OCR text */}
        {!receiptData && (
          <>
            <Text style={styles.heading}>Recognized Receipt Text</Text>
            <Text style={styles.rawText}>
              {rawText || "No OCR text available."}
            </Text>
          </>
        )}

        {/* Navigation buttons */}
        <View style={styles.buttons}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Pressable
            style={[
              styles.confirmButton,
              receipt.items.length === 0 && styles.disabled,
            ]}
            disabled={receipt.items.length === 0}
            onPress={() => router.push("/split-bill/eaters")}
          >
            <Text style={styles.confirmText}>Confirm</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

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
  image: {
    width: "100%",
    height: 280,
    marginBottom: 20,
  },
  restaurant: {
    fontSize: 18,
    color: "#526477",
    marginBottom: 20,
  },
  heading: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1769AA",
    marginVertical: 15,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  itemName: {
    flex: 1,
    fontSize: 16,
    color: "#24364B",
  },
  price: {
    fontSize: 16,
    color: "#24364B",
  },
  divider: {
    height: 1,
    backgroundColor: "#D5E3F5",
    marginVertical: 15,
  },
  total: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1769AA",
  },
  warning: {
    backgroundColor: "#FFF4DB",
    color: "#92400E",
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  rawText: {
    backgroundColor: "#E7F0FC",
    color: "#526477",
    padding: 12,
    borderRadius: 10,
    fontSize: 14,
  },
  buttons: {
    flexDirection: "row",
    gap: 15,
    marginTop: 35,
  },
  backButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#087AF5",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  backText: {
    color: "#087AF5",
    fontWeight: "bold",
  },
  confirmButton: {
    flex: 1,
    backgroundColor: "#087AF5",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  confirmText: {
    color: "white",
    fontWeight: "bold",
  },
  disabled: {
    opacity: 0.5,
  },
});
