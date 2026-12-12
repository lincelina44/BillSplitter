import AppButton from "@/components/AppButton";
import { COLORS, RADIUS, SPACING } from "@/constants/theme";
import { SafeAreaView } from "react-native-safe-area-context";
import { calculateShares } from "@/utils/split-balances";
import { friends as friendList } from "@/data/friends-list";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { supabase } from "../../../lib/supabase";

type Friend = {
  id: string;
  name: string;
  initial: string;
};

type Item = {
  id: string;
  name: string;
  price: number;
  friendIds: string[];
};

export default function MoneyOwedScreen() {
  const params = useLocalSearchParams();
  const payer =
    typeof params.payerData === "string" ? JSON.parse(params.payerData) as Friend : (friendList.find((friend) => friend.id === params.payerId) ?? friendList[0]);
  const payerLabel = payer.id === "1" ? "you" : payer.name;
  const saveInProgress = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const friends: Friend[] = params.friends
    ? JSON.parse(params.friends as string)
    : [];

  const items: Item[] = params.items ? JSON.parse(params.items as string) : [];

  const tax = Number(params.tax ?? 0);
  const tip = Number(params.tip ?? 0);

  const shares = calculateShares(friends, items, tax + tip);
  const debtsToSave = shares
    .filter((share) => share.id !== payer.id && Number.isFinite(share.cents) && share.cents > 0)
    .map((share) => ({
      friendId: share.id,
      friendName: share.name,
      debtorId: share.id,
      creditorId: payer.id,
      creditorName: payer.name,
      amountCents: share.cents,
    }));

  async function handleSaveSplit() {
    if (saveInProgress.current || saved) return;

    if (debtsToSave.length === 0) {
      Alert.alert("Nothing to save", "This split has no amounts owed.");
      return;
    }

    saveInProgress.current = true;
    setSaving(true);

    try {
      const { data, error: sessionError } = await supabase.auth.getSession();

      if (sessionError) {
        Alert.alert("Could not check sign-in", sessionError.message);
        return;
      }

      if (!data.session) {
        Alert.alert(
          "Sign in to save",
          "Log in from Profile before saving a split.",
        );
        return;
      }

      const { error } = await supabase
        .from("saved_splits")
        .insert({ debts: debtsToSave });

      if (error) {
        Alert.alert("Could not save split", error.message);
        return;
      }

      setSaved(true);
      Alert.alert("Split saved");
    } catch {
      Alert.alert(
        "Could not save split",
        "Check your connection and try again.",
      );
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  }

  async function handleShare() {
    if (!debtsToSave.length) return;
    const payerName = payer.id === "1" ? "Me (bill payer)" : payer.name;
    const lines = debtsToSave.map(debt =>
      `${debt.friendName} owes ${payerName}: ${(debt.amountCents / 100).toFixed(2)}`
    );
    const total = debtsToSave.reduce((sum, debt) => sum + debt.amountCents, 0);
    const message = ["BillSplitter — Split Summary", `Paid by: ${payerName}`, "", ...lines, "", `Total owed: ${(total / 100).toFixed(2)}`].join("\n");
    try {
      await Share.share({ message });
    } catch {
      Alert.alert("Could not share split", "Please try again.");
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Money Owed</Text>

      {friends.length === 0 ? (
        <Text>No friends were received. Go back and select friends.</Text>
      ) : debtsToSave.length === 0 ? (
        <Text>No money is owed for this split.</Text>
      ) : (
        <View style={styles.list}>
          {debtsToSave.map((debt) => (
            <View key={debt.debtorId} style={styles.row}>
              <View style={styles.person}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{debt.friendName.charAt(0)}</Text>
                </View>
                <Text style={styles.name}>{debt.debtorId === "1" ? "You" : debt.friendName}</Text>
              </View>
              <Text style={styles.amount}>
                {debt.debtorId === "1" ? "owe" : "owes"} {payerLabel} $
                {(debt.amountCents / 100).toFixed(2)}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <AppButton
          title={saved ? "Saved ✓" : saving ? "Saving…" : "Save Split"}
          onPress={handleSaveSplit}
          disabled={saving || saved || debtsToSave.length === 0}
          variant="primary"
        />
        <AppButton
          title="Share Split"
          onPress={handleShare}
          disabled={debtsToSave.length === 0}
          variant="outline"
        />
        <AppButton
          title="Return Home"
          onPress={() => router.replace("/tabs")}
          disabled={saving}
          variant="secondary"
        />
      </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    color: COLORS.primaryDark,
    marginBottom: SPACING.lg,
  },
  list: {
    gap: SPACING.md,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: SPACING.sm,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    flexWrap: "wrap",
  },
  person: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexShrink: 1,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.primaryDark,
    flexShrink: 1,
  },
  amount: {
    fontSize: 15,
    color: "#159447",
    fontWeight: "600",
    flexShrink: 1,
  },
  actions: {
    marginTop: SPACING.lg,
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.lg,
  },
});
