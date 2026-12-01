import AppButton from "@/components/AppButton";
import AppText from "@/components/AppText";
import { COLORS, RADIUS, SPACING } from "@/constants/theme";
import {
  formatMoney,
  getFriendBalances,
  newOperationId,
  parsePaymentCents,
  recordFriendActivity,
  type FriendBalance,
} from "@/utils/friend-balances";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../../lib/supabase";

export default function BalancesScreen() {
  const [accountId, setAccountId] = useState<string | null>();
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccountId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (accountId) return <AccountBalances key={accountId} accountId={accountId} />;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <AppText variant="title">Balances</AppText>
        {accountId === undefined ? (
          <AppText>Checking sign-in…</AppText>
        ) : (
          <>
            <AppText>Sign in to see balances and record payments.</AppText>
            <AppButton title="Log In" onPress={() => router.push("/login")} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function AccountBalances({ accountId }: { accountId: string }) {
  const [balances, setBalances] = useState<FriendBalance[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const pending = useRef(false);
  const request = useRef<{ key: string; id: string } | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError("");
    getFriendBalances()
      .then((rows) => { if (active) setBalances(rows); })
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accountId, reload]));

  async function savePayment(friend: FriendBalance) {
    if (pending.current) return;

    const cents = parsePaymentCents(amount);
    if (cents <= 0 || cents > Math.abs(friend.balance_cents)) {
      setNotice(`Enter a positive amount up to ${formatMoney(friend.balance_cents)}.`);
      return;
    }

    const delta = friend.balance_cents > 0 ? -cents : cents;
    const key = JSON.stringify([accountId, friend.friend_id, delta]);
    if (request.current?.key !== key) request.current = { key, id: newOperationId() };

    pending.current = true;
    setSaving(true);
    setNotice("");
    try {
      await recordFriendActivity(accountId, request.current.id, "payment", [{
        friend_id: friend.friend_id,
        friend_name: friend.friend_name,
        amount_cents: delta,
      }]);
      request.current = null;
      setSelectedId(undefined);
      setAmount("");
      setNotice("Payment recorded.");
      setReload((value) => value + 1);
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : "Could not record payment.");
      setReload((value) => value + 1);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const visibleBalances = balances.filter((friend) =>
    friend.friend_name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => setReload((value) => value + 1)} />
        }
      >
        <AppText variant="title">Balances</AppText>
        <TextInput
          accessibilityLabel="Search friends"
          placeholder="Search friends"
          value={search}
          onChangeText={setSearch}
          style={styles.input}
        />
        {error ? <AppText>{error}</AppText> : null}
        {notice ? <AppText accessibilityLiveRegion="polite">{notice}</AppText> : null}
        {!loading && !error && visibleBalances.length === 0 && (
          <AppText>{search.trim() ? "No matching friends." : "Save a split to see balances here."}</AppText>
        )}
        {visibleBalances.map((friend) => {
          const balance = friend.balance_cents;
          return (
            <View key={friend.friend_id} style={styles.card}>
              <AppText variant="heading">{friend.friend_name}</AppText>
              <AppText>
                {balance === 0
                  ? "Settled"
                  : `${balance > 0 ? "Owes you" : "You owe"} ${formatMoney(balance)}`}
              </AppText>
              {balance !== 0 && (selectedId === friend.friend_id ? (
                <>
                  <TextInput
                    accessibilityLabel="Payment amount in dollars"
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                    value={amount}
                    editable={!saving}
                    onChangeText={setAmount}
                    style={styles.input}
                  />
                  <AppButton
                    title={saving ? "Saving…" : balance > 0 ? "Save received payment" : "Save sent payment"}
                    onPress={() => savePayment(friend)}
                  />
                </>
              ) : (
                <AppButton title="Record payment" variant="outline" onPress={() => {
                  if (pending.current) return;
                  setSelectedId(friend.friend_id);
                  setAmount("");
                  setNotice("");
                }} />
              ))}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.lg, gap: SPACING.md },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    color: COLORS.text,
  },
  card: {
    gap: SPACING.sm,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
  },
});
