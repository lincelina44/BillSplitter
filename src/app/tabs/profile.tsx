import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AppButton from "@/components/AppButton";
import AppText from "@/components/AppText";
import { COLORS, FONTS, RADIUS, SPACING } from "@/constants/theme";

export default function ProfileScreen() {
  const [notifications, setNotifications] = useState(true);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Page heading */}
        <AppText variant="title">Profile</AppText>

        {/* Profile information */}
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <AppText style={styles.avatarText}>U</AppText>
          </View>

          <View style={styles.profileInfo}>
            <AppText variant="heading">Your Name</AppText>
            <AppText variant="caption">user@email.com</AppText>
          </View>

          <Pressable onPress={() => console.log("Edit profile")}>
            <AppText style={styles.editText}>Edit</AppText>
          </Pressable>
        </View>

        {/* Personal information */}
        <View style={styles.section}>
          <AppText variant="heading">Personal Information</AppText>

          <View style={styles.infoCard}>
            <InfoRow label="Name" value="Your Name" />
            <InfoRow label="Email" value="user@email.com" />
            <InfoRow label="Phone" value="Not added" />
          </View>
        </View>

        {/* App preferences */}
        <View style={styles.section}>
          <AppText variant="heading">Preferences</AppText>

          <View style={styles.infoCard}>
            <View style={styles.preferenceRow}>
              <AppText variant="body">Notifications</AppText>

              <Pressable
                onPress={() => setNotifications(!notifications)}
                style={[styles.toggle, notifications && styles.toggleActive]}
              >
                <View
                  style={[
                    styles.toggleCircle,
                    notifications && styles.toggleCircleActive,
                  ]}
                />
              </Pressable>
            </View>

            <InfoRow label="Currency" value="USD ($)" />
          </View>
        </View>

        {/* Account settings */}
        <View style={styles.section}>
          <AppText variant="heading">Account</AppText>

          <View style={styles.infoCard}>
            <SettingsRow title="Privacy & Security" />
            <SettingsRow title="Help & Support" />
            <SettingsRow title="About BillSplitter" />
          </View>
        </View>

        <View style={styles.logoutContainer}>
          <AppButton
            title="Log In / Create Account"
            onPress={() => router.push("./login")}
            variant="outline"
          />
        </View>

        <AppText variant="caption" style={styles.version}>
          BillSplitter v1.0.0
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

// Reusable information row
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <AppText variant="body">{label}</AppText>
      <AppText variant="caption">{value}</AppText>
    </View>
  );
}

// Reusable settings row
function SettingsRow({ title }: { title: string }) {
  return (
    <Pressable style={styles.settingsRow} onPress={() => console.log(title)}>
      <AppText variant="body">{title}</AppText>
      <AppText style={styles.arrow}>›</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },

  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: SPACING.lg,
    marginBottom: SPACING.xl,
    gap: SPACING.md,
  },

  avatar: {
    width: 65,
    height: 65,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.secondary,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    fontSize: 28,
    fontWeight: "bold",
    color: COLORS.primaryDark,
  },

  profileInfo: {
    flex: 1,
    gap: SPACING.xs,
  },

  editText: {
    color: COLORS.primary,
    fontWeight: "600",
    fontSize: FONTS.body,
  },

  section: {
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },

  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.md,
  },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  preferenceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  toggle: {
    width: 44,
    height: 25,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.border,
    padding: 3,
    justifyContent: "center",
    alignItems: "flex-start",
  },

  toggleActive: {
    backgroundColor: COLORS.primary,
    alignItems: "flex-end",
  },

  toggleCircle: {
    width: 19,
    height: 19,
    borderRadius: RADIUS.round,
    backgroundColor: COLORS.white,
  },

  toggleCircleActive: {
    backgroundColor: COLORS.white,
  },

  settingsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  arrow: {
    fontSize: 24,
    color: COLORS.primary,
  },

  logoutContainer: {
    marginTop: SPACING.sm,
  },

  version: {
    textAlign: "center",
    marginVertical: SPACING.lg,
  },
});
