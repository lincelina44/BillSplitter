import { router } from "expo-router";
import { useState } from "react";
import {
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

type ReceiptItem = {
  id: string;
  name: string;
  price: string;
  quantity: string;
};

export default function ManualReceiptScreen() {
  const [restaurant, setRestaurant] = useState("");
  const [items, setItems] = useState<ReceiptItem[]>([
    { id: "1", name: "", price: "", quantity: "1" },
  ]);

  const addItem = () => {
    setItems((current) => [
      ...current,
      {
        id: Date.now().toString(),
        name: "",
        price: "",
        quantity: "1",
      },
    ]);
  };

  const updateItem = (id: string, field: keyof ReceiptItem, value: string) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  };

  const removeItem = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const total = items.reduce(
    (sum, item) =>
      sum + (parseFloat(item.price) || 0) * (parseInt(item.quantity, 10) || 0),
    0,
  );

  const handleContinue = () => {
    if (!restaurant.trim()) {
      Alert.alert("Missing restaurant", "Enter a restaurant name.");
      return;
    }

    if (
      items.length === 0 ||
      items.some(
        (item) =>
          !item.name.trim() ||
          !Number.isFinite(Number(item.price)) ||
          Number(item.price) <= 0 ||
          !Number.isInteger(Number(item.quantity)) ||
          Number(item.quantity) <= 0,
      )
    ) {
      Alert.alert(
        "Invalid items",
        "Enter a name, positive price, and valid quantity for every item.",
      );
      return;
    }

    // Next step: save the receipt or pass it to
    // your existing confirmation screen.
    router.push({
      pathname: "/split-bill/confirm-receipt",
      params: {
        restaurant: restaurant.trim(),
        items: JSON.stringify(items),
        source: "manual",
      },
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Add Receipt Manually</Text>

      <Text style={styles.label}>Restaurant Name</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter restaurant name"
        value={restaurant}
        onChangeText={setRestaurant}
      />

      <Text style={styles.heading}>Receipt Items</Text>

      {items.map((item) => (
        <View key={item.id} style={styles.itemContainer}>
          <TextInput
            style={styles.input}
            placeholder="Item name"
            value={item.name}
            onChangeText={(value) => updateItem(item.id, "name", value)}
          />

          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.smallInput]}
              placeholder="Price"
              keyboardType="decimal-pad"
              value={item.price}
              onChangeText={(value) => updateItem(item.id, "price", value)}
            />

            <TextInput
              style={[styles.input, styles.smallInput]}
              placeholder="Qty"
              keyboardType="number-pad"
              value={item.quantity}
              onChangeText={(value) => updateItem(item.id, "quantity", value)}
            />
          </View>

          <Pressable onPress={() => removeItem(item.id)}>
            <Text style={styles.remove}>Remove Item</Text>
          </Pressable>
        </View>
      ))}

      <Pressable style={styles.button} onPress={addItem}>
        <Text style={styles.buttonText}>+ Add Item</Text>
      </Pressable>

      <Text style={styles.total}>Total: ${total.toFixed(2)}</Text>

      <Pressable style={styles.button} onPress={handleContinue}>
        <Text style={styles.buttonText}>Continue</Text>
      </Pressable>

      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>Go Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "white",
    padding: 25,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginTop: 60,
    marginBottom: 20,
  },
  heading: {
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 20,
    marginBottom: 15,
  },
  label: {
    fontSize: 16,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  itemContainer: {
    marginBottom: 20,
    padding: 15,
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  smallInput: {
    flex: 1,
  },
  button: {
    backgroundColor: "#333",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginVertical: 10,
  },
  buttonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
  remove: {
    color: "red",
    textAlign: "right",
  },
  total: {
    fontSize: 24,
    fontWeight: "bold",
    marginVertical: 20,
  },
  back: {
    textAlign: "center",
    marginTop: 15,
    color: "#555",
  },
});
