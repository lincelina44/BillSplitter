import AppButton from "@/components/AppButton";
import AppText from "@/components/AppText";
import { COLORS, SPACING } from "@/constants/theme";
import { receipts } from "@/data/receipts";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../../lib/supabase";

type SavedSplit = {
  id: string;
  created_at: string;
  debts: {
    friendId: string;
    friendName: string;
    amountCents: number;
    creditorName?: string;
    paidAt?: string | null;
  }[];
};

export default function HomeScreen() {
  const [savedSplits, setSavedSplits] = useState<SavedSplit[]>([]);
  const [status, setStatus] = useState("");

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadSavedSplits() {
        setSavedSplits([]);
        setStatus("Loading saved splits…");

        try {
          const { data: auth, error: sessionError } =
            await supabase.auth.getSession();

          if (!active) return;
          if (sessionError) throw sessionError;

          if (!auth.session) {
            setStatus("Log in to see your saved splits.");
            return;
          }

          const { data, error } = await supabase
            .from("saved_splits")
            .select("id, created_at, debts")
            .eq("user_id", auth.session.user.id)
            .order("created_at", { ascending: false });

          if (!active) return;
          if (error) throw error;

          setSavedSplits(data ?? []);
          setStatus(data?.length ? "" : "No saved splits yet.");
        } catch (error) {
          if (active) {
            console.error("Could not load saved splits", error);
            setStatus("Could not load saved splits.");
          }
        }
      }

      void loadSavedSplits();

      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Action buttons */}
        <View style={styles.buttonContainer}>
          <AppButton
            title="+ Scan Receipt"
            onPress={() => router.push("/split-bill/scan-receipts")}
            variant="primary"
          />

          <AppButton
            title="+ Manual Entry"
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
            </View>
          ))}

          {receipts.length === 0 && (
            <AppText variant="caption">
              No receipts yet. Start by scanning or adding one!
            </AppText>
          )}
        </View>
        {/* Saved Splits heading, status, and list */}
        <View style={styles.receiptList}>
          <AppText variant="heading">Saved Splits</AppText>

          {status ? <AppText variant="caption">{status}</AppText> : null}

          {savedSplits.length > 0 && (
            <AppButton
              title="View balances and record payments"
              onPress={() => router.push("/tabs/balances")}
              variant="outline"
            />
          )}

          {savedSplits.map((split) => (
            <View key={split.id} style={styles.receiptInfo}>
              <AppText variant="caption">
                {new Date(split.created_at).toLocaleDateString()}
              </AppText>

              {split.debts.map((debt) => {
                const amount = (debt.amountCents / 100).toFixed(2);

                return (
                  <View key={debt.friendId} style={styles.receiptRow}>
                    <View style={styles.receiptInfo}>
                      <AppText variant="body">
                        {debt.paidAt
                          ? `${debt.friendName} paid $${amount}`
                          : `${debt.friendName} → ${debt.creditorName ?? "Me"} · $${amount}`}
                      </AppText>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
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
