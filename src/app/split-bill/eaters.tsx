import { friends } from "@/data/friends-list";
import { Receipt } from "@/types/receipts";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function EatersScreen() {
  const { receiptData } = useLocalSearchParams<{
    receiptData: string;
  }>();

  // Convert the receipt data passed from manual-receipt.tsx
  let receipt: Receipt | null = null;

  try {
    const rawData = Array.isArray(receiptData) ? receiptData[0] : receiptData;

    if (rawData) {
      receipt = JSON.parse(rawData) as Receipt;
    }
  } catch (error) {
    console.error("Could not read receipt data:", error);
  }

  const [selectedEaters, setSelectedEaters] = useState<string[]>([]);
  const [payerId, setPayerId] = useState("1");
  const [step, setStep] = useState<"eaters" | "payer">("eaters");

  function finishSelectingEaters() {
    if (selectedEaters.length === 0) {
      Alert.alert("Select at least one person who ate.");
      return;
    }

    setStep("payer");
  }

  function toggleEater(id: string) {
    setSelectedEaters((current) =>
      current.includes(id)
        ? current.filter((eaterId) => eaterId !== id)
        : [...current, id],
    );
  }

  function continueToSplit(splitType: "equal" | "item") {
    if (!receipt) {
      Alert.alert("Missing receipt", "Please go back and add your receipt.");
      return;
    }

    if (selectedEaters.length === 0) {
      Alert.alert(
        "No friends selected",
        "Please select at least one person who ate.",
      );
      return;
    }

    const params = {
      receiptData: JSON.stringify(receipt),
      selectedEaters: JSON.stringify(selectedEaters),
      splitType,
      payerId,
    };

    if (splitType === "equal") {
      router.push({
        pathname: "/split-bill/money-owed",
        params: {
          payerId,
          friends: JSON.stringify(
            friends.filter((friend) => selectedEaters.includes(friend.id)),
          ),
          items: JSON.stringify([
            {
              id: "equal-split",
              name: "Receipt total",
              price: receipt.total,
              friendIds: selectedEaters,
            },
          ]),
        },
      });
    } else {
      router.push({
        pathname: "/split-bill/assign-friends",
        params,
      });
    }
  }

  if (!receipt) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title}>Receipt Not Found</Text>
          <Text style={styles.instructions}>
            We couldn't load your receipt. Please go back and try again.
          </Text>
          <TouchableOpacity
            style={styles.byItemButton}
            onPress={() => router.back()}
          >
            <Text style={styles.byItemText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Receipt information */}
        <Text style={styles.restaurant}>{receipt.restaurant}</Text>

        {receipt.items.map((item) => (
          <View key={item.id} style={styles.receiptItem}>
            <Text style={styles.itemName}>
              {item.name} × {item.quantity}
            </Text>
            <Text style={styles.itemPrice}>
              ${(item.price * item.quantity).toFixed(2)}
            </Text>
          </View>
        ))}

        <View style={styles.receiptTotal}>
          <Text style={styles.totalLabel}>Receipt Total</Text>
          <Text style={styles.totalAmount}>${receipt.total.toFixed(2)}</Text>
        </View>

        <View style={styles.line} />
        {step === "eaters" ? (
          <>
            <Text style={styles.instructions}>Who ate?</Text>

            <View style={styles.peopleContainer}>
              {friends.map((friend) => {
                const isSelected = selectedEaters.includes(friend.id);

                return (
                  <Pressable
                    key={friend.id}
                    style={styles.person}
                    onPress={() => toggleEater(friend.id)}
                  >
                    <View
                      style={[
                        styles.circle,
                        isSelected && styles.selectedCircle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.initial,
                          isSelected && styles.selectedInitial,
                        ]}
                      >
                        {friend.initial}
                      </Text>
                    </View>

                    <Text>{friend.name}</Text>
                  </Pressable>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.byItemButton}
              onPress={finishSelectingEaters}
            >
              <Text style={styles.byItemText}>Done</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.instructions}>Who paid the bill?</Text>

            <View style={styles.peopleContainer} accessibilityRole="radiogroup">
              {friends.map((friend) => {
                const isSelected = payerId === friend.id;

                return (
                  <Pressable
                    key={friend.id}
                    style={styles.person}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    onPress={() => setPayerId(friend.id)}
                  >
                    <View
                      style={[
                        styles.circle,
                        isSelected && styles.selectedCircle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.initial,
                          isSelected && styles.selectedInitial,
                        ]}
                      >
                        {friend.initial}
                      </Text>
                    </View>

                    <Text>{friend.name}</Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setStep("eaters")}
                style={styles.editButton}
              >
                <Text style={styles.editButtonText}>Edit eaters</Text>
              </Pressable>
            </View>

            <View style={styles.line} />

            <View style={styles.splitButtons}>
              <TouchableOpacity
                style={styles.equalButton}
                onPress={() => continueToSplit("equal")}
              >
                <Text style={styles.equalText}>Equal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.byItemButton}
                onPress={() => continueToSplit("item")}
              >
                <Text style={styles.byItemText}>By Item</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "white",
  },

  content: {
    padding: 25,
  },

  line: {
    height: 1,
    backgroundColor: "#ddd",
    marginVertical: 20,
  },

  restaurant: {
    fontSize: 26,
    fontWeight: "bold",
    marginBottom: 15,
  },

  receiptItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  itemName: {
    fontSize: 15,
    color: "#555",
    flex: 1,
  },

  itemPrice: {
    fontSize: 15,
    color: "#333",
  },

  receiptTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },

  totalLabel: {
    fontSize: 18,
    fontWeight: "bold",
  },

  totalAmount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#087AF5",
  },

  instructions: {
    fontSize: 18,
    marginBottom: 25,
  },

  peopleContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 25,
  },

  person: {
    width: 75,
    alignItems: "center",
    gap: 8,
  },

  circle: {
    height: 55,
    width: 55,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: "#087AF5",
    alignItems: "center",
    justifyContent: "center",
  },

  selectedCircle: {
    backgroundColor: "#087AF5",
  },

  initial: {
    fontSize: 20,
    color: "#087AF5",
    fontWeight: "bold",
  },

  selectedInitial: {
    color: "white",
  },

  splitTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 20,
  },

  splitButtons: {
    flexDirection: "row",
    gap: 15,
  },

  byItemButton: {
    flex: 1,
    borderRadius: 10,
    margin: 15,
    padding: 15,
    backgroundColor: "#087AF5",
    alignItems: "center",
  },

  byItemText: {
    color: "white",
    fontSize: 17,
    fontWeight: "bold",
  },

  equalButton: {
    flex: 1,
    borderWidth: 1,
    margin: 15,
    borderRadius: 10,
    padding: 15,
    alignItems: "center",
  },

  equalText: {
    color: "black",
    fontSize: 17,
    fontWeight: "bold",
  },

  selectedText: {
    textAlign: "center",
    marginTop: 25,
    color: "#666",
  },
  editButton: {
    alignSelf: "center",
    borderColor: "#777",
    borderWidth: 1,
    borderRadius: 5,
    padding: 5,
  },

  editButtonText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#777",
  },
});
