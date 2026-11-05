import { COLORS, FONTS } from "@/constants/theme";
import { StyleSheet, Text, type TextProps } from "react-native";

type Props = TextProps & {
  variant?: "title" | "heading" | "subtitle" | "body" | "caption";
};

export default function AppText({ variant = "body", style, ...props }: Props) {
  return <Text {...props} style={[styles.base, styles[variant], style]} />;
}

const styles = StyleSheet.create({
  base: {
    color: COLORS.text,
  },

  title: {
    fontSize: FONTS.title,
    fontWeight: "bold",
    color: COLORS.primaryDark,
  },

  heading: {
    fontSize: FONTS.heading,
    fontWeight: "bold",
    color: COLORS.primaryDark,
  },

  subtitle: {
    fontSize: FONTS.subtitle,
    color: COLORS.textSecondary,
  },

  body: {
    fontSize: FONTS.body,
  },

  caption: {
    fontSize: FONTS.caption,
    color: COLORS.textSecondary,
  },
});
