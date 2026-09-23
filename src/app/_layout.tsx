import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

      <Stack.Screen
        name="confirm-receipt"
        options={{
          title: "Confirm Receipt",
        }}
      />

      <Stack.Screen
        name="eaters"
        options={{
          title: "Eaters",
        }}
      />
    </Stack>
  );
}
