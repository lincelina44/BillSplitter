import { receipts } from "@/data/receipts";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>BillSplitter</Text>
      <Text style={styles.subtitle}>Split your bill with friends</Text>

      <View style={styles.buttonContainer}>
        <Pressable
          style={styles.button}
          onPress={() => router.push("/split-bill/scan-receipts")}
        >
          <Text style={styles.buttonText}>Scan Receipt</Text>
        </Pressable>
        <Pressable
          style={styles.button}
          onPress={() => router.push("/split-bill/manual-receipt")}
        >
          <Text style={styles.buttonText}>Manually add receipt</Text>
        </Pressable>
      </View>
      <View>
        <Text style={styles.title}>Recent Receipts:</Text>
        {receipts.slice(0, 2).map((receipt) => (
          <View key={receipt.name}>
            <Text>{receipt.restaurant}</Text>
            <Text>{receipt.name}</Text>
            <Text>${receipt.price.toFixed(2)}</Text>
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "white",
    justifyContent: "flex-start",
    padding: 30,
  },

  title: {
    fontSize: 32,
    fontWeight: "bold",
  },

  subtitle: {
    fontSize: 16,
    marginTop: 10,
  },

  buttonContainer: {
    padding: 20,
  },
  button: {
    backgroundColor: "#333",
    paddingVertical: 15,
    paddingHorizontal: 25,
    borderRadius: 10,
    alignItems: "center",
    margin: 10,
  },

  buttonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
});
