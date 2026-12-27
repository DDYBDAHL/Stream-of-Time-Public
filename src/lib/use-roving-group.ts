import { useCallback, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";

export interface UseRovingGroupOptions {
  orientation?: "horizontal" | "vertical" | "both";
}

/**
 * Provides WAI-ARIA roving tabindex and Arrow/Home/End keyboard navigation
 * for tablists and radiogroups, moving DOM focus along with selection.
 */
export function useRovingGroup<T extends string>(
  options: readonly T[],
  value: T,
  onChange: (next: T) => void,
  { orientation = "horizontal" }: UseRovingGroupOptions = {},
) {
  const itemRefs = useRef<(HTMLElement | null)[]>([]);

  const setItemRef = useCallback(
    (index: number) => (node: HTMLElement | null) => {
      itemRefs.current[index] = node;
    },
    [],
  );

  const moveFocusAndSelect = useCallback(
    (nextIndex: number) => {
      const count = options.length;
      if (count === 0) return;
      const wrapped = ((nextIndex % count) + count) % count;
      const nextValue = options[wrapped];
      onChange(nextValue);
      itemRefs.current[wrapped]?.focus();
    },
    [options, onChange],
  );

  const getItemProps = useCallback(
    (id: T, index: number) => {
      const isSelected = id === value;
      const hasAnySelected = options.includes(value);
      const tabIndex = isSelected || (!hasAnySelected && index === 0) ? 0 : -1;

      const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
        const allowH = orientation === "horizontal" || orientation === "both";
        const allowV = orientation === "vertical" || orientation === "both";

        if ((allowH && event.key === "ArrowRight") || (allowV && event.key === "ArrowDown")) {
          event.preventDefault();
          moveFocusAndSelect(index + 1);
        } else if ((allowH && event.key === "ArrowLeft") || (allowV && event.key === "ArrowUp")) {
          event.preventDefault();
          moveFocusAndSelect(index - 1);
        } else if (event.key === "Home") {
          event.preventDefault();
          moveFocusAndSelect(0);
        } else if (event.key === "End") {
          event.preventDefault();
          moveFocusAndSelect(options.length - 1);
        }
      };

      return {
        ref: setItemRef(index),
        tabIndex,
        onKeyDown,
      };
    },
    [value, options, orientation, moveFocusAndSelect, setItemRef],
  );

  return { getItemProps, setItemRef };
}
