import { Check, ChevronDown } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  meta?: string;
  disabled?: boolean;
}

interface CustomSelectProps<T extends string = string> {
  options: readonly CustomSelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  label?: string;
  id?: string;
  className?: string;
  size?: 'sm' | 'md';
  triggerClassName?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

export function CustomSelect<T extends string = string>({
  options,
  value,
  onChange,
  placeholder = 'Оберіть значення',
  disabled = false,
  label,
  id,
  className = '',
  size = 'md',
  triggerClassName = '',
}: CustomSelectProps<T>) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const listboxId = `${controlId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const findNextEnabledIndex = useCallback(
    (startIndex: number, direction: 1 | -1): number => {
      if (options.length === 0) return -1;
      let idx = startIndex;
      for (let i = 0; i < options.length; i += 1) {
        idx = (idx + direction + options.length) % options.length;
        if (!options[idx].disabled) {
          return idx;
        }
      }
      return -1;
    },
    [options],
  );

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const margin = 8;
    const gap = 4;
    const preferredHeight = Math.min(options.length * 36 + 10, 260);
    const spaceBelow = viewportHeight - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;

    const openUpward = spaceBelow < Math.min(preferredHeight, 160) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      110,
      Math.min(260, openUpward ? spaceAbove : spaceBelow),
    );
    const estimatedHeight = Math.min(preferredHeight, maxHeight);

    const top = openUpward
      ? Math.max(margin, rect.top - estimatedHeight - gap)
      : rect.bottom + gap;

    const width = Math.max(rect.width, 180);
    const left = Math.min(
      Math.max(margin, rect.left),
      window.innerWidth - width - margin,
    );

    setMenuPos({ top, left, width, maxHeight });
  }, [options.length]);

  const closeMenu = useCallback((returnFocus = false) => {
    setIsOpen(false);
    setHighlightedIndex(-1);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const openMenu = useCallback(() => {
    if (disabled || options.length === 0) return;
    updateMenuPosition();
    setIsOpen(true);
    const initialIdx =
      selectedIndex >= 0 && !options[selectedIndex].disabled
        ? selectedIndex
        : findNextEnabledIndex(-1, 1);
    setHighlightedIndex(initialIdx);
  }, [disabled, options, selectedIndex, findNextEnabledIndex, updateMenuPosition]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    }

    function handleViewportChange() {
      updateMenuPosition();
    }

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [isOpen, closeMenu, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;
    const menuEl = menuRef.current;
    if (!menuEl) return;
    const optionEl = menuEl.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`,
    );
    optionEl?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, highlightedIndex]);

  const selectOptionAt = useCallback(
    (index: number) => {
      const opt = options[index];
      if (!opt || opt.disabled) return;
      onChange(opt.value);
      closeMenu(true);
    },
    [options, onChange, closeMenu],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    switch (e.code) {
      case 'ArrowDown': {
        e.preventDefault();
        if (!isOpen) {
          openMenu();
        } else {
          setHighlightedIndex((prev) => findNextEnabledIndex(prev, 1));
        }
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        if (!isOpen) {
          openMenu();
        } else {
          setHighlightedIndex((prev) =>
            findNextEnabledIndex(prev < 0 ? 0 : prev, -1),
          );
        }
        break;
      }
      case 'Home': {
        if (isOpen) {
          e.preventDefault();
          setHighlightedIndex(findNextEnabledIndex(-1, 1));
        }
        break;
      }
      case 'End': {
        if (isOpen) {
          e.preventDefault();
          setHighlightedIndex(findNextEnabledIndex(0, -1));
        }
        break;
      }
      case 'Enter':
      case 'Space': {
        e.preventDefault();
        if (!isOpen) {
          openMenu();
        } else if (highlightedIndex >= 0) {
          selectOptionAt(highlightedIndex);
        }
        break;
      }
      case 'Escape': {
        if (isOpen) {
          e.preventDefault();
          closeMenu(true);
        }
        break;
      }
      case 'Tab': {
        if (isOpen) {
          closeMenu(false);
        }
        break;
      }
      default:
        break;
    }
  };

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label ? (
        <label
          htmlFor={controlId}
          className="text-xs font-medium"
          style={{ color: 'var(--pt-muted)' }}
        >
          {label}
        </label>
      ) : null}

      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        disabled={disabled}
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 text-left transition-colors duration-150 disabled:opacity-50 ${
          size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-sm'
        } ${triggerClassName}`}
        style={{
          backgroundColor: 'var(--pt-surface-2)',
          border: `1px solid ${isOpen ? 'var(--pt-accent)' : 'var(--pt-border)'}`,
          borderRadius: 'var(--pt-radius-sm)',
          color: selectedOption ? 'var(--pt-text)' : 'var(--pt-muted)',
        }}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className="truncate font-medium">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.meta ? (
            <span
              className="font-mono-tech shrink-0 text-xs"
              style={{ color: 'var(--pt-muted)' }}
            >
              {selectedOption.meta}
            </span>
          ) : null}
        </span>
        <ChevronDown
          size={15}
          className="shrink-0 transition-transform duration-150"
          style={{
            color: isOpen ? 'var(--pt-accent)' : 'var(--pt-muted)',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        />
      </button>

      {isOpen && menuPos
        ? createPortal(
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              aria-labelledby={controlId}
              className="fixed z-50 overflow-y-auto p-1 shadow-2xl"
              style={{
                top: menuPos.top,
                left: menuPos.left,
                width: menuPos.width,
                maxHeight: menuPos.maxHeight,
                backgroundColor: 'var(--pt-surface-2)',
                border: '1px solid var(--pt-border-strong)',
                borderRadius: 'var(--pt-radius-md)',
                boxShadow: 'var(--pt-shadow-md)',
              }}
            >
              {options.map((option, index) => {
                const isSelected = option.value === value;
                const isHighlighted = index === highlightedIndex;

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={option.disabled}
                    data-option-index={index}
                    onMouseEnter={() => {
                      if (!option.disabled) {
                        setHighlightedIndex(index);
                      }
                    }}
                    onMouseDown={(e) => {
                      e.preventDefault();
                    }}
                    onClick={() => selectOptionAt(index)}
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-sm transition-colors duration-100 disabled:opacity-40"
                    style={{
                      borderRadius: 'var(--pt-radius-sm)',
                      backgroundColor: isSelected
                        ? 'var(--pt-accent-soft)'
                        : isHighlighted
                          ? 'var(--pt-surface-3)'
                          : 'transparent',
                      color: isSelected ? 'var(--pt-accent)' : 'var(--pt-text)',
                    }}
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <span className="truncate font-medium">{option.label}</span>
                      {option.meta ? (
                        <span
                          className="font-mono-tech shrink-0 text-xs"
                          style={{
                            color: isSelected
                              ? 'var(--pt-accent)'
                              : 'var(--pt-muted)',
                            opacity: isSelected ? 0.9 : 0.85,
                          }}
                        >
                          {option.meta}
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <Check
                        size={14}
                        className="shrink-0"
                        style={{ color: 'var(--pt-accent)' }}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
