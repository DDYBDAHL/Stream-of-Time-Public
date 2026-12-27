import { useCallback, useMemo } from "react";
import { Eclipse, Moon, Sun } from "lucide-react";
import { useStream } from "@/lib/store";
import { useTheme, type ThemeMode } from "@/lib/theme";
import { useRovingGroup } from "@/lib/use-roving-group";

const THEMES: { id: ThemeMode; shortLabel: string; label: string; icon: typeof Sun }[] = [
  { id: "light", shortLabel: "Light", label: "Light theme", icon: Sun },
  { id: "dark", shortLabel: "Dark", label: "Dark theme", icon: Moon },
  { id: "darker", shortLabel: "OLED", label: "Darker (OLED) theme", icon: Eclipse },
];

export function ThemeSwitcher() {
  const [theme, setTheme] = useTheme();
  const themeIds = useMemo(() => THEMES.map((item) => item.id), []);

  const applyTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setTheme(nextTheme);
      useStream.setState((cur) => ({
        readingRevision: cur.readingRevision + 1,
        readingUpdatedAt: Date.now(),
      }));
    },
    [setTheme],
  );

  const { getItemProps } = useRovingGroup(themeIds, theme, applyTheme);

  return (
    <div role="radiogroup" aria-label="Theme" className="flex rounded-md border border-border bg-surface p-1">
      {THEMES.map((item, index) => {
        const Icon = item.icon;
        const checked = theme === item.id;
        return (
          <button
            key={item.id}
            {...getItemProps(item.id, index)}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={item.label}
            title={item.label}
            data-theme-option={item.id}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded px-2 text-xs font-medium transition-colors desk:min-h-8 desk:min-w-8 xlarge:px-2 ${
              checked ? "bg-fg text-fg-inverse" : "text-fg hover:bg-inset"
            }`}
            onClick={() => applyTheme(item.id)}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="hidden xlarge:inline">{item.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
