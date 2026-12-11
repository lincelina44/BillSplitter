import { groups } from "@/data/groups";
import { friends } from "@/data/friends-list";
import { getFriendBalances, formatMoney, type FriendBalance } from "@/utils/friend-balances";
import { supabase } from "../../../lib/supabase";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AppButton from "@/components/AppButton";
import AppText from "@/components/AppText";
import { COLORS, RADIUS, SPACING } from "@/constants/theme";

export default function FriendsScreen() {
  const [selectedGroup, setSelectedGroup] = useState("1");

  const [account, setAccount] = useState<string | null>();
  const [rows, setRows] = useState<FriendBalance[]>([]);
  const [notice, setNotice] = useState("Loading balances…");
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccount(session?.user.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useFocusEffect(useCallback(() => {
    let active = true;
    setRows([]);
    setNotice(account ? "Loading balances…" : "Sign in to view balances.");
    if (account) {
      getFriendBalances().then((balances) => {
        if (active) {
          setRows(balances);
          setNotice("");
        }
      }).catch(() => {
        if (active) setNotice("Could not load balances.");
      });
    }
    return () => { active = false; };
  }, [account]));

  const group = groups.find((group) => group.id === selectedGroup);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Page heading */}
        <AppText variant="title">Friends</AppText>

        <View style={styles.buttonContainer}>
          {notice ? <AppText variant="caption">{notice}</AppText> : null}
          {friends.filter((person) => person.id !== "1").map((person) => {
            const net = rows.reduce((sum, row) => {
              if (row.creditor_id === person.id && row.debtor_id === "1") return sum - row.balance_cents;
              if (row.debtor_id === person.id && row.creditor_id === "1") return sum + row.balance_cents;
              return sum;
            }, 0);
            return (
              <View key={person.id} style={styles.friendCard}>
                <AppText variant="heading">{person.name}</AppText>
                {!notice && (
                  <AppText>{net === 0 ? "Settled up" : net < 0
                    ? `You owe ${person.name} ${formatMoney(net)}`
                    : `${person.name} owes you ${formatMoney(net)}`}</AppText>
                )}
              </View>
            );
          })}
          <AppButton title="View balances and payments" onPress={() => router.push("/tabs/balances")} />
        </View>

        {/* Groups heading */}
        <AppText variant="heading">Groups</AppText>

        {/* Group tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {groups.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setSelectedGroup(item.id)}
              style={[
                styles.tab,
                selectedGroup === item.id && styles.activeTab,
              ]}
            >
              <AppText
                variant="body"
                style={[
                  styles.tabText,
                  selectedGroup === item.id && styles.activeTabText,
                ]}
              >
                {item.name}
              </AppText>
            </Pressable>
          ))}


        </ScrollView>

        {/* Selected group friends */}
        <View style={styles.friendsContainer}>
          {group ? (
            <AppText variant="body">{group.friends}</AppText>
          ) : (
            <AppText variant="caption">
              Select a group to see your friends.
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
    gap: SPACING.sm,
    alignItems: "stretch",
    marginVertical: SPACING.lg,
  },

  friendCard: {
    padding: SPACING.md,
    gap: SPACING.xs,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  tabBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },

  tab: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
  },

  activeTab: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  tabText: {
    color: COLORS.text,
  },

  activeTabText: {
    color: COLORS.white,
    fontWeight: "600",
  },

  plusButton: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.round,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  plus: {
    fontSize: 24,
    color: COLORS.primary,
  },

  friendsContainer: {
    marginTop: SPACING.lg,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    minHeight: 100,
  },
});
