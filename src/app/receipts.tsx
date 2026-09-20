import { receipts } from "@/data/receipts";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ReceiptsScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Receipts</Text>
      {receipts.map((receipt) => (
        <View style={styles.receipt} key={receipt.name}>
          <Text style={styles.heading}>{receipt.name}</Text>
          <Text style={styles.restaurantName}> {receipt.restaurant} </Text>
          <Text style={styles.price}> ${receipt.price.toFixed(2)} </Text>
        </View>
      ))}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "white",
    padding: 30,
  },

  title: {
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 25,
  },

  receiptCard: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 20,
  },

  heading: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 10,
  },

  restaurantName: {
    fontSize: 16,
    marginBottom: 15,
  },

  price: {
    fontSize: 24,
    fontWeight: "bold",
  },
  receipt: {
    padding: 10,
  },
});
