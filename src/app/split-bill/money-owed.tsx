import { COLORS, FONTS, RADIUS, SPACING } from "@/constants/theme";
import { friends as friendList } from "@/data/friends-list";
import { calculateShares } from "@/utils/split-balances";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";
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
    friendList.find((friend) => friend.id === params.payerId) ?? friendList[0];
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
    .filter(
      (share) =>
        share.id !== payer.id &&
        Number.isFinite(share.cents) &&
        share.cents > 0,
    )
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

  return (
    <View style={styles.container}>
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
                  <Text style={styles.avatarText}>
                    {debt.friendName.charAt(0)}
                  </Text>
                </View>
                <Text style={styles.name}>
                  {debt.debtorId === "1" ? "You" : debt.friendName}
                </Text>
              </View>
              <Text style={styles.amount}>
                {debt.debtorId === "1" ? "owe" : "owes"} {payerLabel} $
                {(debt.amountCents / 100).toFixed(2)}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.bottom}>
        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSaveSplit}
          disabled={saving || saved}
        >
          <Text style={styles.saveText}>
            {saved ? "Saved" : saving ? "Saving…" : "Save Split"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.shareButton}
          onPress={() => {
            // Add Share API later.
          }}
        >
          <Text style={styles.shareText}>↗ Share</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.returnButton}
          onPress={() => router.replace("/")}
        >
          <Text style={styles.returnText}>⌂ Return</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    paddingHorizontal: 24,
    paddingTop: 70,
  },
  title: {
    fontSize: 36,
    fontWeight: "700",
    marginBottom: 35,
  },
  list: {
    gap: 25,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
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
    backgroundColor: "#222",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  name: {
    fontSize: 18,
    fontWeight: "600",
  },
  amount: {
    fontSize: 15,
    color: "#159447",
    fontWeight: "600",
    flexShrink: 0,
  },
  bottom: {
    marginTop: SPACING.xl,
    marginBottom: SPACING.xl,
    gap: SPACING.md,
  },

  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
  },

  saveText: {
    color: COLORS.white,
    fontSize: FONTS.body,
    fontWeight: "600",
  },

  shareButton: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
  },

  shareText: {
    color: COLORS.primary,
    fontSize: FONTS.body,
    fontWeight: "600",
  },

  returnButton: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
  },

  returnText: {
    color: COLORS.primary,
    fontSize: FONTS.body,
    fontWeight: "600",
  },
});
