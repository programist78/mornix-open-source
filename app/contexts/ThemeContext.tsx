import AsyncStorage from "@react-native-async-storage/async-storage";
import createContextHook from "@nkzw/create-context-hook";
import { useCallback, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "@mealion_theme";

export type Theme = "light" | "dark";

export interface ThemeColors {
  primary: string;
  accent: string;
  text: string;
  background: string;
  white: string;
  gray: string;
  darkGray: string;
  lightGray: string;
  success: string;
  error: string;
  border: string;
}

export const lightTheme: ThemeColors = {
  primary: "#1E1E1E",
  accent: "#9FFF6C",
  text: "#1E1E1E",
  background: "#FFFFFF",
  white: "#FFFFFF",
  gray: "#D1D5DB",
  darkGray: "#6B7280",
  lightGray: "#F9FAFB",
  success: "#22C55E",
  error: "#EF4444",
  border: "#E5E7EB",
};

export const darkTheme: ThemeColors = {
  primary: "#A4F4B5",
  accent: "#9FFF6C",
  text: "#FFFFFF",
  background: "#1E1E1E",
  white: "#2D2D2D",
  gray: "#6B7280",
  darkGray: "#D1D5DB",
  lightGray: "#2D2D2D",
  success: "#22C55E",
  error: "#EF4444",
  border: "#3D3D3D",
};

export const [ThemeProvider, useTheme] = createContextHook(() => {
  const [theme, setTheme] = useState<Theme>("light");
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    loadTheme();
  }, []);

  const loadTheme = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored && (stored === "light" || stored === "dark")) {
        setTheme(stored);
      }
    } catch (error) {
      console.error("Failed to load theme:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTheme = useCallback(async () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, newTheme);
    } catch (error) {
      console.error("Failed to save theme:", error);
    }
  }, [theme]);

  const colors = theme === "light" ? lightTheme : darkTheme;

  return useMemo(
    () => ({
      theme,
      colors,
      toggleTheme,
      isLoading,
    }),
    [theme, colors, toggleTheme, isLoading]
  );
});
