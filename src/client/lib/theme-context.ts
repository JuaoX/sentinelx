import { createContext, useContext } from "react";

export type ThemePreference = "light" | "dark";
export type ResolvedTheme = ThemePreference;

/** Mesma chave usada por `public/theme-init.js` (aplicado antes da primeira pintura). */
export const THEME_STORAGE_KEY = "sentinelx-theme";

export const THEME_LABELS: Record<ThemePreference, string> = {
  light: "Claro",
  dark: "Escuro",
};

export interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark";
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme precisa ser usado dentro de ThemeProvider.");
  }
  return context;
}
