import { scanReceipt } from "@/utils/ocr";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function ScanReceiptScreen() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Take a picture of the receipt
  const takeReceiptPhoto = async () => {
    try {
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

      if (!result.canceled && result.assets.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error("Camera error:", error);

      Alert.alert("Camera Error", "Could not take a receipt photo.");
    }
  };

  // Choose an existing receipt from the photo gallery
  const chooseReceiptPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 1,
      });

      if (!result.canceled && result.assets.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error("Gallery error:", error);

      Alert.alert("Gallery Error", "Could not select a receipt photo.");
    }
  };

  // Send the receipt to the OCR backend
  const processReceipt = async () => {
    if (!imageUri) {
      Alert.alert("No Receipt", "Please take a picture of your receipt first.");
      return;
    }

    if (loading) return;

    setLoading(true);

    try {
      // Returns OCR text and bounding-box coordinates
      const result = await scanReceipt(imageUri);

      if (!result.text.trim()) {
        Alert.alert(
          "No Text Detected",
          "Try taking a clearer picture of your receipt.",
        );
        return;
      }

      // Debug information
      console.log("OCR raw text:", result.text);
      console.log("OCR coordinate blocks:", result.blocks.length);

      // Pass both raw text and coordinates
      // to the confirmation screen
      router.push({
        pathname: "/split-bill/confirm-receipt",
        params: {
          imageUri,
          receiptText: result.text,
          ocrBlocks: JSON.stringify(result.blocks),
        },
      });
    } catch (error) {
      console.error("Receipt scanning failed:", error);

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
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Scan Your Receipt</Text>

      <Text style={styles.subtitle}>
        Take a clear photo of your restaurant receipt or select an existing
        image.
      </Text>

      {/* Receipt preview */}
      {imageUri ? (
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: imageUri }}
            style={styles.receiptImage}
            resizeMode="contain"
          />
        </View>
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderText}>
            Your receipt preview will appear here.
          </Text>
        </View>
      )}

      {/* Camera button */}
      <TouchableOpacity
        style={[styles.primaryButton, loading && styles.disabledButton]}
        onPress={takeReceiptPhoto}
        disabled={loading}
      >
        <Text style={styles.buttonText}>Take Receipt Photo</Text>
      </TouchableOpacity>

      {/* Gallery button */}
      <TouchableOpacity
        style={[styles.secondaryButton, loading && styles.disabledButton]}
        onPress={chooseReceiptPhoto}
        disabled={loading}
      >
        <Text style={styles.secondaryButtonText}>Choose From Gallery</Text>
      </TouchableOpacity>

      {/* Scan button */}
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

      {/* Back button */}
      <TouchableOpacity onPress={() => router.back()} disabled={loading}>
        <Text style={styles.backButton}>Go Back</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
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
    lineHeight: 24,
  },
  imageContainer: {
    height: 260,
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    marginBottom: 20,
    overflow: "hidden",
  },
  receiptImage: {
    width: "100%",
    height: "100%",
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
    fontSize: 16,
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
    justifyContent: "center",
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
    borderWidth: 0,
    color: "#2563EB",
    fontSize: 16,
    fontWeight: "600",
  },
  backButton: {
    textAlign: "center",
    marginTop: 12,
    color: "#64748B",
    fontSize: 16,
  },
});
