import { useRef } from "react";
import { Eclipse, Moon, Sun } from "lucide-react";
import { useStream } from "@/lib/store";
import { useTheme, type ThemeMode } from "@/lib/theme";

const THEMES: { id: ThemeMode; shortLabel: string; label: string; icon: typeof Sun }[] = [
  { id: "light", shortLabel: "Light", label: "Light theme", icon: Sun },
  { id: "dark", shortLabel: "Dark", label: "Dark theme", icon: Moon },
  { id: "darker", shortLabel: "OLED", label: "Darker (OLED) theme", icon: Eclipse },
];

export function ThemeSwitcher() {
  const [theme, setTheme] = useTheme();
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function applyTheme(nextTheme: ThemeMode) {
    setTheme(nextTheme);
    useStream.setState((cur) => ({
      readingRevision: cur.readingRevision + 1,
      readingUpdatedAt: Date.now(),
    }));
  }

  function moveSelection(currentIndex: number, delta: number) {
    const nextIndex = (currentIndex + delta + THEMES.length) % THEMES.length;
    const next = THEMES[nextIndex];
    if (!next) return;
    applyTheme(next.id);
    buttonRefs.current[nextIndex]?.focus();
  }

  return (
    <div role="radiogroup" aria-label="Theme" className="flex rounded-md border border-border bg-surface p-0.5">
      {THEMES.map((item, index) => {
        const Icon = item.icon;
        const checked = theme === item.id;
        return (
          <button
            key={item.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={item.label}
            title={item.label}
            data-theme-option={item.id}
            className={`inline-flex min-h-11 items-center gap-1 rounded px-2 text-sm transition-colors ${
              checked ? "bg-fg text-fg-inverse" : "text-fg hover:bg-inset"
            }`}
            onClick={() => applyTheme(item.id)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                moveSelection(index, 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                moveSelection(index, -1);
              }
            }}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">{item.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
