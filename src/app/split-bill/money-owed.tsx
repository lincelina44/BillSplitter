import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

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

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Money Owed</Text>

      {friends.length === 0 ? (
        <Text>No friends were received. Go back and select friends.</Text>
      ) : (
        <View style={styles.list}>
          {friends
            .filter((friend) => totals[friend.id] > 0)
            .map((friend) => (
              <View key={friend.id} style={styles.row}>
                <View style={styles.person}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{friend.initial}</Text>
                  </View>

                  <Text style={styles.name}>{friend.name}</Text>
                </View>

                <Text style={styles.amount}>
                  owes you ${totals[friend.id].toFixed(2)}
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
