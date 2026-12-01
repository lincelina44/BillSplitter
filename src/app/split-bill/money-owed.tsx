import AppButton from "@/components/AppButton";
import AppText from "@/components/AppText";
import { COLORS, SPACING } from "@/constants/theme";
import { friends as friendList } from "@/data/friends-list";
import type { Receipt } from "@/types/receipts";
import {
  formatMoney,
  newOperationId,
  recordFriendActivity,
  type FriendAmount,
} from "@/utils/friend-balances";
import {
  calculateShares,
  type SplitItem,
  type SplitPerson,
} from "@/utils/split-balances";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, Share, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../../lib/supabase";

const me = friendList[0];

function readSplit(params: Record<string, string | string[] | undefined>) {
  const payer = friendList.find((friend) => friend.id === params.payerId) ?? me;
  try {
    if (typeof params.friends === "string" && typeof params.items === "string") {
      const people: SplitPerson[] = JSON.parse(params.friends);
      const items: SplitItem[] = JSON.parse(params.items);
      return {
        payer,
        shares: calculateShares(people, items, Number(params.tax ?? 0) + Number(params.tip ?? 0)),
      };
    }

    if (typeof params.receiptData === "string" && typeof params.selectedEaters === "string") {
      const receipt: Receipt = JSON.parse(params.receiptData);
      const selected: string[] = JSON.parse(params.selectedEaters);
      const people = friendList.filter((friend) => selected.includes(friend.id));
      return { payer, shares: calculateShares(people, [{ price: receipt.total, friendIds: selected }], 0) };
    }
  } catch {
    // A missing or invalid route payload is presented as an empty split.
  }
  return { payer, shares: [] };
}

export default function MoneyOwedScreen() {
  const params = useLocalSearchParams();
  const { payer, shares } = readSplit(params);
  const [operationId] = useState(() =>
    typeof params.operationId === "string" && params.operationId
      ? params.operationId
      : newOperationId(),
  );
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");

  const owed = shares.filter((share) => share.id !== payer.id && share.cents > 0);
  const entries: FriendAmount[] = owed.flatMap((share) => {
    if (payer.id === me.id) {
      return [{ friend_id: share.id, friend_name: share.name, amount_cents: share.cents }];
    }
    if (share.id === me.id) {
      return [{ friend_id: payer.id, friend_name: payer.name, amount_cents: -share.cents }];
    }
    return [];
  });

  async function saveSplit() {
    if (pending.current || saved || !entries.length) return;

    pending.current = true;
    setSaving(true);
    setMessage("");
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw new Error(error.message);
      if (!data.session) {
        setMessage("Sign in from Profile to save splits to your balances.");
        return;
      }
      await recordFriendActivity(data.session.user.id, operationId, "split", entries);
      setSaved(true);
      setMessage("Split saved to Balances.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not save split.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const lines = owed.map((share) => {
    const debtor = share.id === me.id ? "You owe" : `${share.name} owes`;
    return `${debtor} ${payer.id === me.id ? "you" : payer.name} ${formatMoney(share.cents)}`;
  });

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title">Money Owed</AppText>
        {shares.length === 0 && <AppText>Go back and select who shared the receipt.</AppText>}
        {shares.length > 0 && owed.length === 0 && <AppText>No money is owed for this split.</AppText>}
        {owed.map((share, index) => <AppText key={share.id}>{lines[index]}</AppText>)}
        {message ? <AppText accessibilityLiveRegion="polite">{message}</AppText> : null}
        {entries.length > 0 && !saved && (
          <AppButton title={saving ? "Saving…" : "Save split"} onPress={saveSplit} />
        )}
        {saved && <AppButton title="View balances" onPress={() => router.replace("/tabs/balances")} />}
        {owed.length > 0 && (
          <AppButton title="Share" variant="outline" onPress={async () => {
            try {
              await Share.share({ message: lines.join("\n") });
            } catch {
              setMessage("Could not share this split.");
            }
          }} />
        )}
        <View>
          <AppButton title="Return Home" variant="secondary" onPress={() => router.replace("/tabs")} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.lg, gap: SPACING.md },
});
