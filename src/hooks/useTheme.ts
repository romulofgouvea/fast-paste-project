import { useEffect } from "react";
import { getSetting, onSettingsChanged } from "../lib/settingsStore";

export type ThemeMode = "light" | "dark" | "system";

export const ACCENT_PRESETS: Record<string, string> = {
  "Debian Red": "#d70a53",
  "Rosa": "#ec4899",
  "Laranja Cítrico": "#f97316",
  "Verde Esmeralda": "#10b981",
  "Ciano": "#06b6d4",
  "GNOME (Adwaita)": "#3584e4",
  "Roxo Moderno": "#8b5cf6"
};

async function readSettings(): Promise<{ theme: ThemeMode; accent: string }> {
  const theme = ((await getSetting<string>("theme")) as ThemeMode) || "system";
  const accent = (await getSetting<string>("accent")) || ACCENT_PRESETS["GNOME (Adwaita)"];
  return { theme, accent };
}

function applyTheme(theme: ThemeMode, accent: string) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = theme === "dark" || (theme === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.setProperty("--accent-color", accent);
}

/**
 * Aplica tema (claro/escuro/sistema) e accent color na raiz do documento.
 * Reage a mudanças do SO (prefers-color-scheme) e a alterações feitas na
 * janela de configurações (evento fpaste://settings-changed).
 */
export function useTheme() {
  useEffect(() => {
    let mode: ThemeMode = "system";
    let accent = ACCENT_PRESETS["GNOME (Adwaita)"];

    const sync = () => applyTheme(mode, accent);
    const reload = () =>
      readSettings().then((s) => {
        mode = s.theme;
        accent = s.accent;
        sync();
      });

    void reload();

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", sync);
    const unlisten = onSettingsChanged(reload);

    return () => {
      media.removeEventListener("change", sync);
      void unlisten.then((fn) => fn());
    };
  }, []);
}
