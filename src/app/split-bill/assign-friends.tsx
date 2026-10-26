import { router } from "expo-router";
import { useState } from "react";
import {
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
  friendIds: string[];
};

const friends: Friend[] = [
  { id: "0", name: "Me", initial: "M" },
  { id: "1", name: "Anna", initial: "A" },
  { id: "2", name: "Bob", initial: "B" },
];

export default function AssignFriendsScreen() {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const [items, setItems] = useState<Item[]>([
    {
      id: "1",
      name: "California Rolls",
      price: 6.99,
      friendIds: [],
    },
    {
      id: "2",
      name: "Chicken Wings",
      price: 8.99,
      friendIds: [],
    },
    {
      id: "3",
      name: "Edamame",
      price: 2.5,
      friendIds: [],
    },
  ]);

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
    router.push({
      pathname: "/split-bill/money-owed",
      params: {
        items: JSON.stringify(items),
        friends: JSON.stringify(friends),
      },
    });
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
      <Text style={styles.instructions}>Click an item to add friend</Text>

      {/* ITEMS */}
      <View style={styles.itemsContainer}>
        {items.map((item) => {
          const selected = selectedItemId === item.id;

          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.itemRow, selected && styles.selectedItem]}
              onPress={() => setSelectedItemId(item.id)}
            >
              <View>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.price}>${item.price.toFixed(2)}</Text>
              </View>

              <View style={styles.dots}>
                {item.friendIds.map((friendId) => {
                  const friend = friends.find(
                    (person) => person.id === friendId,
                  );

                  return (
                    <View key={friendId} style={styles.smallCircle}>
                      <Text style={styles.smallInitial}>{friend?.initial}</Text>
                    </View>
                  );
                })}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* FRIEND SELECTION */}
      <View style={styles.friendSection}>
        <Text style={styles.sectionTitle}>Select friend</Text>

        {!selectedItemId ? (
          <Text style={styles.hint}>Select an item first</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {friends.map((friend) => {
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
                    <Text style={styles.friendInitial}>{friend.initial}</Text>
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
    backgroundColor: "#fff",
    paddingHorizontal: 24,
    paddingTop: 55,
  },

  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  back: {
    fontSize: 42,
    fontWeight: "300",
  },

  close: {
    fontSize: 34,
  },

  title: {
    fontSize: 34,
    fontWeight: "700",
    marginTop: 15,
  },

  instructions: {
    fontSize: 16,
    color: "#666",
    marginTop: 8,
    marginBottom: 25,
  },

  itemsContainer: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#ddd",
  },

  itemRow: {
    minHeight: 75,
    paddingVertical: 14,
    paddingHorizontal: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },

  selectedItem: {
    backgroundColor: "#f2f2f2",
  },

  itemName: {
    fontSize: 18,
    fontWeight: "600",
  },

  price: {
    marginTop: 5,
    color: "#666",
  },

  dots: {
    flexDirection: "row",
    gap: 5,
  },

  smallCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#222",
    alignItems: "center",
    justifyContent: "center",
  },

  smallInitial: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },

  friendSection: {
    marginTop: 25,
  },

  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 15,
  },

  hint: {
    color: "#777",
    fontSize: 15,
  },

  friend: {
    alignItems: "center",
    marginRight: 22,
  },

  friendCircle: {
    width: 55,
    height: 55,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: "#222",
    alignItems: "center",
    justifyContent: "center",
  },

  friendSelected: {
    backgroundColor: "#222",
  },

  friendInitial: {
    fontSize: 20,
    fontWeight: "600",
    color: "#888",
  },

  friendName: {
    marginTop: 6,
    fontSize: 14,
  },

  calculateButton: {
    backgroundColor: "#111",
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: "auto",
    marginBottom: 35,
  },

  calculateText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
});
