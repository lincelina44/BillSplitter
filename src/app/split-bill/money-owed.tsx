import { friends as friendList } from "@/data/friends-list";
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
  console.log("Payer received:", params.payerId);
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

  const totals: Record<string, number> = {};

  friends.forEach((friend) => {
    totals[friend.id] = 0;
  });

  // Calculate the subtotal of the assigned receipt items.
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);

  // Divide each item equally among its assigned friends.
  items.forEach((item) => {
    if (item.friendIds.length === 0) return;

    const amountPerPerson = item.price / item.friendIds.length;

    item.friendIds.forEach((friendId) => {
      totals[friendId] = (totals[friendId] || 0) + amountPerPerson;
    });
  });

  // Allocate tax and tip proportionally to each person's food share.
  friends.forEach((friend) => {
    if (subtotal === 0) return;

    const foodShare = totals[friend.id];
    const taxShare = (foodShare / subtotal) * tax;
    const tipShare = (foodShare / subtotal) * tip;

    totals[friend.id] += taxShare + tipShare;
  });

  const debtsToSave = friends
    .map((friend) => ({
      friendId: friend.id,
      friendName: friend.name,
      amountCents: Math.round(totals[friend.id] * 100),
    }))
    .filter(
      ({ amountCents }) => Number.isFinite(amountCents) && amountCents > 0,
    );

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
      ) : (
        <View style={styles.list}>
          {friends
            .filter((friend) => friend.id !== payer.id && totals[friend.id] > 0)
            .map((friend) => (
              <View key={friend.id} style={styles.row}>
                <View style={styles.person}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{friend.initial}</Text>
                  </View>

                  <Text style={styles.name}>{friend.name}</Text>
                </View>

                <Text style={styles.amount}>
                  {friend.id === "1" ? "owe" : "owes"} {payerLabel} $
                  {totals[friend.id].toFixed(2)}
                </Text>
              </View>
            ))}
        </View>
      )}

      <View style={styles.bottom}>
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
      <TouchableOpacity
        style={styles.shareButton}
        onPress={handleSaveSplit}
        disabled={saving || saved}
      >
        <Text style={styles.shareText}>
          {saved ? "Saved" : saving ? "Saving…" : "Save Split"}
        </Text>
      </TouchableOpacity>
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
    marginTop: "auto",
    marginBottom: 50,
    alignItems: "center",
    gap: 18,
  },
  shareButton: {
    borderWidth: 2,
    borderColor: "#111",
    borderRadius: 9,
    paddingVertical: 12,
    paddingHorizontal: 35,
  },
  shareText: {
    fontSize: 18,
    fontWeight: "600",
  },
  returnButton: {
    paddingVertical: 10,
    paddingHorizontal: 25,
  },
  returnText: {
    fontSize: 17,
    fontWeight: "600",
  },
});
