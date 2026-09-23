import { scannedReceipt } from "@/data/scannedReceipt";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ConfirmReceiptScreen() {
  const subtotal = scannedReceipt.items.reduce(
    (total, item) => total + item.price,
    0,
  );

  const total = subtotal + scannedReceipt.tax + scannedReceipt.tip;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Confirm</Text>

        <Text style={styles.restaurant}>{scannedReceipt.restaurant}</Text>

        <View style={styles.line} />

        <Text style={styles.sectionTitle}>Items</Text>

        {scannedReceipt.items.map((item) => (
          <View style={styles.row} key={item.id}>
            <Text style={styles.itemName}>{item.name}</Text>

            <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
          </View>
        ))}

        <View style={styles.summary}>
          <View style={styles.row}>
            <Text>Subtotal</Text>
            <Text>${subtotal.toFixed(2)}</Text>
          </View>

          <View style={styles.row}>
            <Text>Tax</Text>
            <Text>${scannedReceipt.tax.toFixed(2)}</Text>
          </View>

          <View style={styles.row}>
            <Text>Tip</Text>
            <Text>${scannedReceipt.tip.toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.line} />

        <View style={styles.totalRow}>
          <Text style={styles.totalText}>Total</Text>

          <Text style={styles.totalText}>${total.toFixed(2)}</Text>
        </View>

        <View style={styles.buttons}>
          <Pressable style={styles.editButton}>
            <Text style={styles.editButtonText}>Edit</Text>
          </Pressable>

          <Pressable
            style={styles.confirmButton}
            onPress={() => router.push("/split-bill/eaters")}
          >
            <Text style={styles.confirmButtonText}>Confirm</Text>
          </Pressable>
        </View>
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

  title: {
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 5,
  },

  restaurant: {
    fontSize: 17,
    color: "#666",
    marginBottom: 20,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
  },

  line: {
    height: 1,
    backgroundColor: "#ddd",
    marginVertical: 15,
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  itemName: {
    fontSize: 17,
  },

  itemPrice: {
    fontSize: 17,
  },

  summary: {
    marginTop: 30,
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  totalText: {
    fontSize: 25,
    fontWeight: "bold",
  },

  buttons: {
    flexDirection: "row",
    gap: 15,
    marginTop: 35,
  },

  editButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 15,
    alignItems: "center",
  },

  editButtonText: {
    fontSize: 17,
    fontWeight: "bold",
  },

  confirmButton: {
    flex: 1,
    backgroundColor: "#087AF5",
    borderRadius: 10,
    padding: 15,
    alignItems: "center",
  },

  confirmButtonText: {
    fontSize: 17,
    fontWeight: "bold",
    color: "white",
  },
});
