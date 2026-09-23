import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const friends = [
  {
    id: "1",
    name: "Me",
    initial: "M",
  },
  {
    id: "2",
    name: "Anna",
    initial: "A",
  },
  {
    id: "3",
    name: "Bob",
    initial: "B",
  },
  {
    id: "4",
    name: "Carl",
    initial: "C",
  },
  {
    id: "5",
    name: "Joe",
    initial: "J",
  },
  {
    id: "6",
    name: "Dude",
    initial: "D",
  },
];

export default function EatersScreen() {
  const [selectedEaters, setSelectedEaters] = useState<string[]>([]);

  function toggleEater(id: string) {
    if (selectedEaters.includes(id)) {
      setSelectedEaters(selectedEaters.filter((eaterId) => eaterId !== id));
    } else {
      setSelectedEaters([...selectedEaters, id]);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Eaters</Text>

        <View style={styles.line} />

        <Text style={styles.instructions}>Select friend(s) who ate:</Text>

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
                  style={[styles.circle, isSelected && styles.selectedCircle]}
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

        <View style={styles.line} />

        <Text style={styles.splitTitle}>Split:</Text>

        <View style={styles.splitButtons}>
          <Pressable style={styles.splitButton}>
            <Text style={styles.splitButtonText}>Equal</Text>
          </Pressable>

          <Pressable style={styles.byItemButton}>
            <Text style={styles.byItemText}>By Item</Text>
          </Pressable>
        </View>

        <Text style={styles.selectedText}>
          {selectedEaters.length} eater(s) selected
        </Text>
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
  },

  line: {
    height: 1,
    backgroundColor: "#ddd",
    marginVertical: 20,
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

  splitButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 15,
    alignItems: "center",
  },

  splitButtonText: {
    fontSize: 17,
    fontWeight: "bold",
  },

  byItemButton: {
    flex: 1,
    borderRadius: 10,
    padding: 15,
    backgroundColor: "#087AF5",
    alignItems: "center",
  },

  byItemText: {
    color: "white",
    fontSize: 17,
    fontWeight: "bold",
  },

  selectedText: {
    textAlign: "center",
    marginTop: 25,
    color: "#666",
  },
});
