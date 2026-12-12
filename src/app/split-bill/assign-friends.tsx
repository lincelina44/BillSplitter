import { COLORS, FONTS, RADIUS, SPACING } from "@/constants/theme";
import { friends as friendList } from "@/data/friends-list";
import { Receipt } from "@/types/receipts";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type Friend = {
  id: string;
  name: string;
  initial: string;
};

type Item = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  friendIds: string[];
};

export default function AssignFriendsScreen() {
  const { receiptData, selectedEaters, payerId, friendData, payerData } = useLocalSearchParams<{
    receiptData: string;
    selectedEaters: string;
    payerId?: string;
    friendData?: string;
    payerData?: string;
  }>();

  // Read the receipt passed from Eaters.
  let receipt: Receipt | null = null;
  let selectedFriendIds: string[] = [];

  try {
    const rawReceipt = Array.isArray(receiptData)
      ? receiptData[0]
      : receiptData;

    const rawFriends = Array.isArray(selectedEaters)
      ? selectedEaters[0]
      : selectedEaters;

    if (rawReceipt) {
      receipt = JSON.parse(rawReceipt) as Receipt;
    }

    if (rawFriends) {
      selectedFriendIds = JSON.parse(rawFriends) as string[];
    }
  } catch (error) {
    console.error("Could not load receipt or friends:", error);
  }

  // Only show friends selected on the previous screen.
  const availableFriends: Friend[] = (friendData ? JSON.parse(friendData) as Friend[] : friendList).filter((friend) =>
    selectedFriendIds.includes(friend.id),
  );

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Create editable assignment data from the actual receipt.
  const [items, setItems] = useState<Item[]>(
    () =>
      receipt?.items.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        friendIds: [],
      })) ?? [],
  );

  function toggleFriend(friendId: string) {
    if (!selectedItemId) return;

    setItems((currentItems) =>
      currentItems.map((item) => {
        if (item.id !== selectedItemId) return item;

        const alreadySelected = item.friendIds.includes(friendId);

        return {
          ...item,
          friendIds: alreadySelected
            ? item.friendIds.filter((id) => id !== friendId)
            : [...item.friendIds, friendId],
        };
      }),
    );
  }

  function handleCalculate() {
    if (!receipt) {
      Alert.alert("Missing receipt", "Please go back and add your receipt.");
      return;
    }

    if (availableFriends.length === 0) {
      Alert.alert("No friends selected", "Go back and select your friends.");
      return;
    }

    const unassignedItems = items.filter((item) => item.friendIds.length === 0);

    if (unassignedItems.length > 0) {
      Alert.alert(
        "Unassigned items",
        "Please assign at least one friend to every receipt item.",
      );
      return;
    }

    router.push({
      pathname: "/split-bill/money-owed",
      params: {
        items: JSON.stringify(
          items.map((item) => ({
            ...item,
            price: item.price * item.quantity,
          })),
        ),
        friends: JSON.stringify(availableFriends),
        tax: String(receipt?.tax ?? 0),
        tip: String(receipt?.tip ?? 0),
        payerId: payerId ?? "1",
        ...(payerData ? { payerData } : {}),
      },
    });
  }

  if (!receipt) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Receipt Not Found</Text>
        <Text style={styles.instructions}>
          Please go back and try adding your receipt again.
        </Text>

        <TouchableOpacity
          style={styles.calculateButton}
          onPress={() => router.back()}
        >
          <Text style={styles.calculateText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top row */}
      <View style={styles.topRow}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>‹</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.close}>×</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>Assign Friends</Text>
      <Text style={styles.instructions}>
        Select an item, then choose who shared it.
      </Text>

      {/* Restaurant and receipt total */}
      <View style={styles.receiptHeader}>
        <Text style={styles.restaurant}>{receipt.restaurant}</Text>
        <Text style={styles.receiptTotal}>
          Total: ${receipt.total.toFixed(2)}
        </Text>
      </View>

      {/* ITEMS */}
      <ScrollView
        style={styles.itemsContainer}
        showsVerticalScrollIndicator={false}
      >
        {items.map((item) => {
          const selected = selectedItemId === item.id;

          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.itemRow, selected && styles.selectedItem]}
              onPress={() => setSelectedItemId(item.id)}
            >
              <View style={styles.itemDetails}>
                <Text style={styles.itemName}>{item.name}</Text>

                <Text style={styles.price}>
                  ${item.price.toFixed(2)} × {item.quantity} = $
                  {(item.price * item.quantity).toFixed(2)}
                </Text>
              </View>

              <View style={styles.dots}>
                {item.friendIds.map((friendId) => {
                  const friend = availableFriends.find(
                    (person) => person.id === friendId,
                  );

                  return friend ? (
                    <View key={friendId} style={styles.smallCircle}>
                      <Text style={styles.smallInitial}>{friend.initial}</Text>
                    </View>
                  ) : null;
                })}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* FRIEND SELECTION */}
      <View style={styles.friendSection}>
        <Text style={styles.sectionTitle}>Select Friends</Text>

        {!selectedItemId ? (
          <Text style={styles.hint}>Select an item first.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {availableFriends.map((friend) => {
              const item = items.find(
                (currentItem) => currentItem.id === selectedItemId,
              );

              const isSelected = item?.friendIds.includes(friend.id) ?? false;

              return (
                <TouchableOpacity
                  key={friend.id}
                  style={styles.friend}
                  onPress={() => toggleFriend(friend.id)}
                >
                  <View
                    style={[
                      styles.friendCircle,
                      isSelected && styles.friendSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.friendInitial,
                        isSelected && styles.friendInitialSelected,
                      ]}
                    >
                      {friend.initial}
                    </Text>
                  </View>

                  <Text style={styles.friendName}>{friend.name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      <TouchableOpacity
        style={styles.calculateButton}
        onPress={handleCalculate}
      >
        <Text style={styles.calculateText}>Calculate</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
  },

  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  back: {
    fontSize: 42,
    color: COLORS.primaryDark,
    fontWeight: "300",
  },

  close: {
    fontSize: 34,
    color: COLORS.primaryDark,
  },

  title: {
    fontSize: FONTS.title,
    fontWeight: "bold",
    color: COLORS.primaryDark,
    marginTop: SPACING.sm,
  },

  instructions: {
    fontSize: FONTS.body,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.md,
  },

  receiptHeader: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
  },

  restaurant: {
    fontSize: FONTS.subtitle,
    fontWeight: "bold",
    color: COLORS.primaryDark,
  },

  receiptTotal: {
    fontSize: FONTS.body,
    color: COLORS.primary,
    fontWeight: "bold",
    marginTop: SPACING.xs,
  },

  itemsContainer: {
    flexGrow: 0,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },

  itemRow: {
    minHeight: 75,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  selectedItem: {
    backgroundColor: COLORS.surface,
  },

  itemDetails: {
    flex: 1,
  },

  itemName: {
    fontSize: FONTS.body,
    fontWeight: "600",
    color: COLORS.text,
  },

  price: {
    marginTop: SPACING.xs,
    color: COLORS.textSecondary,
    fontSize: FONTS.caption,
  },

  dots: {
    flexDirection: "row",
    gap: SPACING.xs,
  },

  smallCircle: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  smallInitial: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "bold",
  },

  friendSection: {
    marginTop: SPACING.lg,
  },

  sectionTitle: {
    fontSize: FONTS.heading,
    fontWeight: "bold",
    color: COLORS.primaryDark,
    marginBottom: SPACING.md,
  },

  hint: {
    color: COLORS.textSecondary,
    fontSize: FONTS.body,
  },

  friend: {
    alignItems: "center",
    marginRight: SPACING.lg,
  },

  friendCircle: {
    width: 55,
    height: 55,
    borderRadius: RADIUS.round,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  friendSelected: {
    backgroundColor: COLORS.primary,
  },

  friendInitial: {
    fontSize: 20,
    fontWeight: "600",
    color: COLORS.primary,
  },

  friendInitialSelected: {
    color: COLORS.white,
  },

  friendName: {
    marginTop: SPACING.xs,
    fontSize: FONTS.caption,
    color: COLORS.text,
  },

  calculateButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: "center",
    marginTop: "auto",
    marginBottom: SPACING.lg,
  },

  calculateText: {
    color: COLORS.white,
    fontSize: FONTS.subtitle,
    fontWeight: "bold",
  },
});
