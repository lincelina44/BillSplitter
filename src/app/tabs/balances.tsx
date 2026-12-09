import AppButton from "@/components/AppButton";
import AppText from "@/components/AppText";
import { COLORS, RADIUS, SPACING } from "@/constants/theme";
import { friends } from "@/data/friends-list";
import {
  formatMoney,
  getFriendBalances,
  newOperationId,
  parsePaymentCents,
  recordPersonPayment,
  type FriendBalance,
} from "@/utils/friend-balances";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../../lib/supabase";

function personName(id: string) {
  return friends.find((friend) => friend.id === id)?.name ?? id;
}

export default function BalancesScreen() {
  const [accountId, setAccountId] = useState<string | null>();
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccountId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (accountId)
    return <AccountBalances key={accountId} accountId={accountId} />;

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
  const [creditorFilter, setCreditorFilter] = useState<string>();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const pending = useRef(false);
  const request = useRef<{ key: string; id: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError("");
      getFriendBalances()
        .then((rows) => {
          if (active) setBalances(rows);
        })
        .catch((reason: Error) => {
          if (active) setError(reason.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [accountId, reload]),
  );

  async function savePayment(balance: FriendBalance) {
    if (pending.current) return;

    const cents = parsePaymentCents(amount);
    if (cents <= 0 || cents > balance.balance_cents) {
      setNotice(
        `Enter a positive amount up to ${formatMoney(balance.balance_cents)}.`,
      );
      return;
    }

    const key = JSON.stringify([balance.debtor_id, balance.creditor_id, cents]);
    if (request.current?.key !== key)
      request.current = { key, id: newOperationId() };

    pending.current = true;
    setSaving(true);
    setNotice("");
    try {
      await recordPersonPayment(accountId, request.current.id, balance, cents);
      request.current = null;
      setSelectedId(undefined);
      setAmount("");
      setNotice("Payment recorded.");
      setReload((value) => value + 1);
    } catch (reason) {
      setNotice(
        reason instanceof Error ? reason.message : "Could not record payment.",
      );
      setReload((value) => value + 1);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const groups = new Map<string, FriendBalance[]>();
  for (const balance of balances) {
    const rows = groups.get(balance.creditor_id) ?? [];
    rows.push(balance);
    groups.set(balance.creditor_id, rows);
  }

  const creditorIds = [
    ...new Set([...friends.map((friend) => friend.id), ...groups.keys()]),
  ];
  const creditorOptions = [
    { id: undefined, label: "Everyone" },
    ...creditorIds.map((id) => ({
      id,
      label: id === "1" ? "Me" : personName(id),
    })),
  ];
  const selectedCreditor = creditorOptions.find(
    (option) => option.id === creditorFilter,
  );
  const query = search.trim().toLowerCase();
  const visibleGroups = Array.from(groups).filter(
    ([creditorId, rows]) =>
      (creditorFilter === undefined || creditorId === creditorFilter) &&
      (personName(creditorId).toLowerCase().includes(query) ||
        rows.some((row) =>
          personName(row.debtor_id).toLowerCase().includes(query),
        )),
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => setReload((value) => value + 1)}
          />
        }
      >
        <AppText variant="title">Balances</AppText>
        <View style={styles.debt}>
          <AppText>Who is owed?</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Who is owed? ${selectedCreditor?.label ?? "Everyone"}`}
            accessibilityState={{ expanded: dropdownOpen }}
            style={[styles.input, styles.dropdownButton]}
            onPress={() => setDropdownOpen((open) => !open)}
          >
            <AppText>{selectedCreditor?.label ?? "Everyone"}</AppText>
            <AppText>{dropdownOpen ? "▴" : "▾"}</AppText>
          </Pressable>
          {dropdownOpen && (
            <View style={styles.card}>
              {creditorOptions.map((option) => (
                <Pressable
                  key={option.id ?? "everyone"}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: option.id === creditorFilter,
                  }}
                  style={styles.option}
                  onPress={() => {
                    setCreditorFilter(option.id);
                    setDropdownOpen(false);
                  }}
                >
                  <AppText>{option.label}</AppText>
                </Pressable>
              ))}
            </View>
          )}
        </View>
        {error ? <AppText>{error}</AppText> : null}
        {notice ? (
          <AppText accessibilityLiveRegion="polite">{notice}</AppText>
        ) : null}
        {!loading && !error && visibleGroups.length === 0 && (
          <AppText>
            {query
              ? "No matching balances."
              : creditorFilter === undefined
                ? "No outstanding balances."
                : "No outstanding balances for this person."}
          </AppText>
        )}
        {visibleGroups.map(([creditorId, rows]) => {
          const total = rows.reduce((sum, row) => sum + row.balance_cents, 0);

          return (
            <View key={creditorId} style={styles.card}>
              <AppText variant="heading">
                {creditorId === "1"
                  ? "You are"
                  : `${personName(creditorId)} is`}{" "}
                owed {formatMoney(total)}
              </AppText>
              {rows.map((row) => {
                const pairId = JSON.stringify([row.debtor_id, row.creditor_id]);
                const debtorLabel =
                  row.debtor_id === "1"
                    ? "You owe"
                    : `${personName(row.debtor_id)} owes`;

                return (
                  <View key={pairId} style={styles.debt}>
                    <AppText>
                      {debtorLabel} {formatMoney(row.balance_cents)}
                    </AppText>
                    {selectedId === pairId ? (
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
                          title={saving ? "Saving…" : "Save payment"}
                          onPress={() => savePayment(row)}
                        />
                      </>
                    ) : (
                      <AppButton
                        title="Record payment"
                        variant="outline"
                        onPress={() => {
                          if (pending.current) return;
                          setSelectedId(pairId);
                          setAmount("");
                          setNotice("");
                        }}
                      />
                    )}
                  </View>
                );
              })}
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
  debt: { gap: SPACING.sm },
  dropdownButton: { flexDirection: "row", justifyContent: "space-between" },
  option: { padding: SPACING.sm },
  card: {
    gap: SPACING.sm,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
  },
});
