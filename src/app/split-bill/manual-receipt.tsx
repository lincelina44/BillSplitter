import { COLORS, FONTS, RADIUS, SPACING } from "@/constants/theme";
import { Receipt } from "@/types/receipts";
import type { AIReceipt } from "@/utils/ocr";
import {
  parseReceiptText,
  readOCRBlocks,
  reconstructReceiptRows,
} from "@/utils/receiptParser";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type FormItem = {
  id: string;
  name: string;
  price: string;
  quantity: string;
};

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function formatAmount(value: number | undefined): string {
  return value != null && Number.isFinite(value) ? String(value) : "";
}

function getParsedReceipt(
  aiReceipt: string,
  receiptText: string,
): Receipt | null {
  // First choice: Gemini AI
  if (aiReceipt) {
    try {
      const parsed = JSON.parse(aiReceipt) as AIReceipt;

      const validItems =
        Array.isArray(parsed.items) &&
        parsed.items.every(
          (item) =>
            typeof item.name === "string" &&
            typeof item.price === "number" &&
            Number.isFinite(item.price) &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0,
        );

      if (
        validItems &&
        typeof parsed.restaurant === "string" &&
        ["subtotal", "tax", "tip", "total"].every(
          (key) =>
            typeof parsed[key as keyof AIReceipt] === "number" &&
            Number.isFinite(parsed[key as keyof AIReceipt] as number),
        )
      ) {
        console.log("Using Gemini AI parser");
        return parsed;
      }
    } catch (error) {
      console.warn("Invalid Gemini receipt:", error);
    }
  }

  // Second choice: existing regex parser
  if (receiptText.trim()) {
    console.log("Using regex fallback parser");
    return parseReceiptText(receiptText);
  }

  return null;
}

export default function ManualReceiptScreen() {
  const { imageUri, receiptText, ocrBlocks, aiReceipt } = useLocalSearchParams<{
    imageUri?: string;
    receiptText?: string;
    ocrBlocks?: string;
    aiReceipt?: string;
  }>();

  // Use Gemini AI first, regex parser as fallback
  const scannedReceipt = useMemo<Receipt | null>(() => {
    const aiParam = getParam(aiReceipt);
    const textParam = getParam(receiptText);
    const blocksParam = getParam(ocrBlocks);

    // Reconstruct the OCR text if coordinates are available
    let text = textParam;

    if (blocksParam) {
      const blocks = readOCRBlocks(blocksParam);
      const rows = reconstructReceiptRows(blocks);

      if (rows.length > 0) {
        text = rows.join("\n");
      }
    }

    return getParsedReceipt(aiParam, text);
  }, [aiReceipt, receiptText, ocrBlocks]);

  const [restaurant, setRestaurant] = useState(
    scannedReceipt?.restaurant ?? "",
  );

  const [items, setItems] = useState<FormItem[]>(() => {
    if (scannedReceipt?.items?.length) {
      return scannedReceipt.items.map((item, index) => ({
        id: item.id || `ocr-${index}`,
        name: item.name ?? "",
        price: formatAmount(item.price),
        quantity: String(item.quantity || 1),
      }));
    }

    return [{ id: "1", name: "", price: "", quantity: "1" }];
  });

  const [tax, setTax] = useState(formatAmount(scannedReceipt?.tax));
  const [tip, setTip] = useState(formatAmount(scannedReceipt?.tip));
  useEffect(() => {
    if (!scannedReceipt) return;

    setRestaurant(scannedReceipt.restaurant ?? "");

    setItems(
      scannedReceipt.items.length > 0
        ? scannedReceipt.items.map((item, index) => ({
            id: item.id || `ocr-${index}`,
            name: item.name,
            price: formatAmount(item.price),
            quantity: String(item.quantity || 1),
          }))
        : [{ id: "1", name: "", price: "", quantity: "1" }],
    );

    setTax(formatAmount(scannedReceipt.tax));
    setTip(formatAmount(scannedReceipt.tip));
  }, [scannedReceipt]);
  // Calculate subtotal from the editable item fields.
  const subtotal = items.reduce((sum, item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;

    return sum + price * quantity;
  }, 0);

  const taxAmount = Number(tax) || 0;
  const tipAmount = Number(tip) || 0;
  const total = subtotal + taxAmount + tipAmount;

  const updateItem = (id: string, field: keyof FormItem, value: string) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addItem = () => {
    setItems((current) => [
      ...current,
      {
        id: Date.now().toString(),
        name: "",
        price: "",
        quantity: "1",
      },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const handleContinue = () => {
    if (!restaurant.trim()) {
      Alert.alert("Missing restaurant", "Enter a restaurant name.");
      return;
    }

    if (items.length === 0) {
      Alert.alert("Missing items", "Add at least one receipt item.");
      return;
    }

    const invalidItem = items.some(
      (item) =>
        !item.name.trim() ||
        item.price.trim() === "" ||
        !Number.isFinite(Number(item.price)) ||
        Number(item.price) <= 0 ||
        item.quantity.trim() === "" ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0,
    );

    if (invalidItem) {
      Alert.alert(
        "Invalid items",
        "Each item needs a name, positive price, and valid quantity.",
      );
      return;
    }

    if (
      tax.trim() !== "" &&
      (!Number.isFinite(Number(tax)) || Number(tax) < 0)
    ) {
      Alert.alert("Invalid tax", "Enter a valid tax amount.");
      return;
    }

    if (
      tip.trim() !== "" &&
      (!Number.isFinite(Number(tip)) || Number(tip) < 0)
    ) {
      Alert.alert("Invalid tip", "Enter a valid tip amount.");
      return;
    }

    const receipt: Receipt = {
      restaurant: restaurant.trim(),
      items: items.map((item) => ({
        id: item.id,
        name: item.name.trim(),
        price: Number(item.price),
        quantity: Number(item.quantity),
      })),
      subtotal: Number(subtotal.toFixed(2)),
      tax: Number(taxAmount.toFixed(2)),
      tip: Number(tipAmount.toFixed(2)),
      total: Number(total.toFixed(2)),
    };

    router.push({
      pathname: "/split-bill/eaters",
      params: {
        receiptData: JSON.stringify(receipt),
      },
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>
          {scannedReceipt ? "Review Receipt" : "Add Receipt"}
        </Text>

        <Text style={styles.subtitle}>
          {scannedReceipt
            ? "Check the scanned details and make any corrections."
            : "Enter your restaurant bill details below."}
        </Text>

        {imageUri ? (
          <View style={styles.imageContainer}>
            <Text style={styles.sectionTitle}>Scanned Receipt</Text>
            <Image
              source={{ uri: getParam(imageUri) }}
              style={styles.receiptImage}
              resizeMode="contain"
            />
          </View>
        ) : null}

        {/* Restaurant */}
        <View style={styles.section}>
          <Text style={styles.label}>Restaurant Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter restaurant name"
            placeholderTextColor={COLORS.textSecondary}
            value={restaurant}
            onChangeText={setRestaurant}
          />
        </View>

        {/* Items */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Receipt Items</Text>

          {items.map((item, index) => (
            <View key={item.id} style={styles.itemCard}>
              <View style={styles.itemHeader}>
                <Text style={styles.itemTitle}>Item {index + 1}</Text>

                <Pressable
                  onPress={() => removeItem(item.id)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove item ${index + 1}`}
                >
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </View>

              <TextInput
                style={styles.input}
                placeholder="Item name"
                placeholderTextColor={COLORS.textSecondary}
                value={item.name}
                onChangeText={(value) => updateItem(item.id, "name", value)}
              />

              <View style={styles.inputRow}>
                <View style={styles.inputColumn}>
                  <Text style={styles.smallLabel}>Price ($)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0.00"
                    placeholderTextColor={COLORS.textSecondary}
                    keyboardType="decimal-pad"
                    value={item.price}
                    onChangeText={(value) =>
                      updateItem(item.id, "price", value)
                    }
                  />
                </View>

                <View style={styles.inputColumn}>
                  <Text style={styles.smallLabel}>Quantity</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="1"
                    placeholderTextColor={COLORS.textSecondary}
                    keyboardType="number-pad"
                    value={item.quantity}
                    onChangeText={(value) =>
                      updateItem(item.id, "quantity", value)
                    }
                  />
                </View>
              </View>

              <Text style={styles.itemSubtotal}>
                Item total: $
                {(
                  (Number(item.price) || 0) * (Number(item.quantity) || 0)
                ).toFixed(2)}
              </Text>
            </View>
          ))}

          <Pressable
            style={styles.secondaryButton}
            onPress={addItem}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryButtonText}>+ Add Item</Text>
          </Pressable>
        </View>

        {/* Tax and tip */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Additional Charges</Text>

          <View style={styles.inputRow}>
            <View style={styles.inputColumn}>
              <Text style={styles.label}>Tax ($)</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="decimal-pad"
                value={tax}
                onChangeText={setTax}
              />
            </View>

            <View style={styles.inputColumn}>
              <Text style={styles.label}>Tip ($)</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="decimal-pad"
                value={tip}
                onChangeText={setTip}
              />
            </View>
          </View>
        </View>

        {/* Total summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.sectionTitle}>Receipt Summary</Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>${subtotal.toFixed(2)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tax</Text>
            <Text style={styles.summaryValue}>${taxAmount.toFixed(2)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tip</Text>
            <Text style={styles.summaryValue}>${tipAmount.toFixed(2)}</Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
          </View>
        </View>

        {/* Actions */}
        <Pressable
          style={styles.primaryButton}
          onPress={handleContinue}
          accessibilityRole="button"
        >
          <Text style={styles.primaryButtonText}>Continue</Text>
        </Pressable>

        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flexGrow: 1,
    padding: SPACING.lg,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xl,
  },
  title: {
    fontSize: FONTS.title,
    fontWeight: "bold",
    color: COLORS.primaryDark,
    marginBottom: SPACING.xs,
  },
  subtitle: {
    fontSize: FONTS.body,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
    lineHeight: 23,
  },
  section: {
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: FONTS.heading,
    fontWeight: "bold",
    color: COLORS.primaryDark,
    marginBottom: SPACING.md,
  },
  label: {
    fontSize: FONTS.body,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  smallLabel: {
    fontSize: FONTS.caption,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    fontSize: FONTS.body,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  itemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  itemTitle: {
    fontSize: FONTS.subtitle,
    fontWeight: "bold",
    color: COLORS.primaryDark,
  },
  removeText: {
    fontSize: FONTS.caption,
    color: COLORS.danger,
    fontWeight: "600",
  },
  inputRow: {
    flexDirection: "row",
    gap: SPACING.md,
  },
  inputColumn: {
    flex: 1,
  },
  itemSubtotal: {
    fontSize: FONTS.caption,
    color: COLORS.textSecondary,
    textAlign: "right",
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: FONTS.body,
    fontWeight: "bold",
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  summaryLabel: {
    fontSize: FONTS.body,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: FONTS.body,
    color: COLORS.text,
    fontWeight: "500",
  },
  summaryDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.sm,
  },
  totalLabel: {
    fontSize: FONTS.subtitle,
    fontWeight: "bold",
    color: COLORS.primaryDark,
  },
  totalValue: {
    fontSize: FONTS.heading,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: "center",
    marginBottom: SPACING.sm,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: FONTS.subtitle,
    fontWeight: "bold",
  },
  backButton: {
    padding: SPACING.md,
    alignItems: "center",
  },
  backButtonText: {
    color: COLORS.textSecondary,
    fontSize: FONTS.body,
  },
  imageContainer: {
    marginBottom: SPACING.lg,
  },
  receiptImage: {
    width: "100%",
    height: 220,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
  },
});
