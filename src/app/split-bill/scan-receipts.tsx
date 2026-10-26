import { scanReceipt } from "@/utils/ocr";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function ScanReceiptScreen() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const takeReceiptPhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Camera Permission",
        "Please allow camera access to scan your receipt.",
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
    }
  };

  const chooseReceiptPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
    }
  };

  const processReceipt = async () => {
    if (!imageUri) {
      Alert.alert("No Receipt", "Please take a picture of your receipt first.");
      return;
    }

    setLoading(true);

    try {
      // Send the image to your backend and Google Cloud Vision.
      const receiptText = await scanReceipt(imageUri);

      if (!receiptText.trim()) {
        Alert.alert(
          "No Text Detected",
          "Try taking a clearer picture of your receipt.",
        );
        return;
      }

      // Pass the recognized text to the confirmation screen.
      router.push({
        pathname: "/split-bill/confirm-receipt",
        params: {
          imageUri: imageUri,
          receiptText: receiptText,
        },
      });
    } catch (error) {
      Alert.alert(
        "Scanning Failed",
        error instanceof Error
          ? error.message
          : "Could not process your receipt. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Scan Your Receipt</Text>

      <Text style={styles.subtitle}>
        Take a clear picture of your restaurant receipt.
      </Text>

      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={styles.receiptImage}
          resizeMode="contain"
        />
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderText}>
            Your receipt preview will appear here.
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={takeReceiptPhoto}
        disabled={loading}
      >
        <Text style={styles.buttonText}>Take Receipt Photo</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={chooseReceiptPhoto}
        disabled={loading}
      >
        <Text style={styles.secondaryButtonText}>Choose From Gallery</Text>
      </TouchableOpacity>

      {imageUri && (
        <TouchableOpacity
          style={[styles.primaryButton, loading && styles.disabledButton]}
          onPress={processReceipt}
          disabled={loading}
        >
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.buttonText}>Reading Receipt...</Text>
            </View>
          ) : (
            <Text style={styles.buttonText}>Process Receipt</Text>
          )}
        </TouchableOpacity>
      )}

      <TouchableOpacity onPress={() => router.back()} disabled={loading}>
        <Text style={styles.backButton}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#1E3A8A",
  },
  subtitle: {
    fontSize: 16,
    color: "#666666",
    marginBottom: 24,
  },
  placeholder: {
    height: 240,
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    padding: 16,
  },
  placeholderText: {
    color: "#64748B",
    textAlign: "center",
  },
  receiptImage: {
    width: "100%",
    height: 240,
    marginBottom: 20,
  },
  primaryButton: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 12,
  },
  disabledButton: {
    opacity: 0.7,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: "#2563EB",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 12,
  },
  secondaryButtonText: {
    color: "#2563EB",
    fontSize: 16,
    fontWeight: "600",
  },
  backButton: {
    textAlign: "center",
    marginTop: 12,
    color: "#64748B",
  },
});
