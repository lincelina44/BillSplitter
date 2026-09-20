import { groups } from "@/data/groups";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function FriendsScreen() {
  const [selectedGroup, setSelectedGroup] = useState("1");
  return (
    <SafeAreaView
      style={{
        flex: 1,
        justifyContent: "flex-start",
        backgroundColor: "white",
        padding: 30,
      }}
    >
      <Text style={styles.title}>groups</Text>
      <View style={styles.buttonContainer}>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Import contact</Text>
        </Pressable>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Add friend</Text>
        </Pressable>
      </View>
      <View>
        <Text style={styles.title}>Group</Text>
      </View>
      <View style={styles.tabBar}>
        {groups.map((groups) => (
          <Pressable
            key={groups.id}
            onPress={() => setSelectedGroup(groups.id)}
            style={[
              styles.tab,
              selectedGroup === groups.id && styles.activeTab,
            ]}
          >
            <Text>{groups.name}</Text>
          </Pressable>
        ))}

        <Pressable style={styles.plusButton}>
          <Text style={styles.plus}>+</Text>
        </Pressable>
      </View>

      <View>
        <Text>Group</Text>

        {groups.map((groups) => (
          <Text key={groups.friends}>{groups.friends}</Text>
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
    alignItems: "center",
  },

  title: {
    fontSize: 32,
    fontWeight: "bold",
  },

  subtitle: {
    fontSize: 16,
    marginTop: 10,
  },

  tabBar: {
    fontSize: 16,
    marginTop: 10,
    flexDirection: "row",
  },

  tab: {
    fontSize: 16,
    marginTop: 10,
    borderWidth: 1,
    padding: 5,
  },

  activeTab: {
    backgroundColor: "#E5E7EB",
    borderBottomWidth: 2,
    borderBottomColor: "#007AFF",
  },

  plus: {
    fontSize: 16,
    color: "magenta",
  },
  plusButton: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
    alignItems: "center",
    margin: 10,
    borderWidth: 2,
    borderColor: "dark-slate-gray",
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
