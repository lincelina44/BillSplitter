import { receipts } from "@/data/receipts";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ReceiptsScreen() {
  const items = [
    { name: "Burger", price: 15 },
    { name: "Fries", price: 6 },
    { name: "Drink", price: 4 },
  ];
  const subtotal = items.reduce((total, item) => total + item.price, 0);

  const tax = subtotal * 0.08875;
  const tip = subtotal * 0.2;
  const total = subtotal + tax + tip;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        //contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.title}>Receipts</Text>
        {receipts.map((receipt) => (
          <View
            // style={styles.receipt}
            key={receipt.name}
          >
            <Text style={styles.heading}>{receipt.name}</Text>
            <Text style={styles.restaurantName}> {receipt.restaurant} </Text>
            <Text style={styles.price}> ${receipt.price.toFixed(2)} </Text>
          </View>
        ))}

        <View style={styles.calculator}>
          <Text style={styles.calculatorTitle}>Bill Calculator</Text>

          {items.map((item) => (
            <View style={styles.row} key={item.name}>
              <Text>{item.name}</Text>
              <Text>${item.price.toFixed(2)}</Text>
            </View>
          ))}

          <View style={styles.row}>
            <Text>Subtotal</Text>
            <Text>${subtotal.toFixed(2)}</Text>
          </View>

          <View style={styles.row}>
            <Text>Tax</Text>
            <Text>${tax.toFixed(2)}</Text>
          </View>

          <View style={styles.row}>
            <Text>Tip</Text>
            <Text>${tip.toFixed(2)}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.totalText}>Total</Text>
            <Text style={styles.totalText}>${total.toFixed(2)}</Text>
          </View>
        </View>
      </ScrollView>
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
  calculator: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 20,
    marginTop: 20,
  },

  calculatorTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 15,
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  totalText: {
    fontSize: 20,
    fontWeight: "bold",
  },
});
