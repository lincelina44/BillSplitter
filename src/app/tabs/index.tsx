import AppButton from "@/components/AppButton";
import AppText from "@/components/AppText";
import { COLORS, SPACING } from "@/constants/theme";
import { receipts } from "@/data/receipts";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Action buttons */}
        <View style={styles.buttonContainer}>
          <AppButton
            title="▣  Scan Receipt"
            onPress={() => router.push("/split-bill/scan-receipts")}
            variant="outline"
          />

          <AppButton
            title="＋  Manual Entry"
            onPress={() => router.push("/split-bill/manual-receipt")}
            variant="outline"
          />
        </View>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Past receipts */}
        <AppText variant="heading">Past Receipts:</AppText>

        <View style={styles.receiptList}>
          {receipts.slice(0, 5).map((receipt) => (
            <View key={receipt.name} style={styles.receiptRow}>
              {/* Receipt information */}
              <View style={styles.receiptInfo}>
                <AppText variant="body" style={styles.receiptName}>
                  {receipt.name}
                </AppText>

                <AppText variant="body">{receipt.restaurant}</AppText>

                <AppText variant="caption">${receipt.price.toFixed(2)}</AppText>
              </View>

              {/* Edit and delete icons */}
              <View style={styles.receiptActions}>
                <Text style={styles.editIcon}>✎</Text>
                <Text style={styles.deleteIcon}>▣</Text>
              </View>
            </View>
          ))}

          {receipts.length === 0 && (
            <AppText variant="caption">
              No receipts yet. Start by scanning or adding one!
            </AppText>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },

  buttonContainer: {
    alignItems: "flex-start",
    gap: SPACING.sm,
    marginVertical: SPACING.lg,
    marginLeft: SPACING.sm,
  },

  divider: {
    height: 1.5,
    backgroundColor: COLORS.secondary,
    marginBottom: SPACING.md,
  },

  receiptList: {
    gap: SPACING.lg,
    paddingHorizontal: SPACING.sm,
    marginTop: SPACING.md,
  },

  receiptRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  receiptInfo: {
    flex: 1,
    gap: SPACING.xs,
  },

  receiptName: {
    fontWeight: "600",
  },

  receiptActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.lg,
    paddingHorizontal: SPACING.sm,
  },

  editIcon: {
    fontSize: 23,
    color: COLORS.primary,
  },

  deleteIcon: {
    fontSize: 20,
    color: COLORS.textSecondary,
  },
});
