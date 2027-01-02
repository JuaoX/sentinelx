import { Moon, Sun } from "lucide-react";

import { Button } from "@/client/components/ui/button";
import { THEME_LABELS, useTheme } from "@/client/lib/theme-context";

/** Alterna diretamente entre os temas claro e escuro a cada clique. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  const nextTheme = isDark ? "light" : "dark";
  const label = `Alternar para tema ${THEME_LABELS[nextTheme].toLowerCase()}`;
  const Icon = isDark ? Moon : Sun;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="text-muted-foreground hover:text-foreground"
      aria-label={label}
      title={label}
      onClick={() => setTheme(nextTheme)}
    >
      <Icon aria-hidden="true" />
    </Button>
  );
}
