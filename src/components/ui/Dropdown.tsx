import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface DropdownMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void;
}

interface DropdownMenuProps {
  items: DropdownMenuItem[];
  align?: 'left' | 'right';
  placement?: 'bottom' | 'top';
  trigger?: (props: {
    isOpen: boolean;
    toggle: () => void;
    triggerRef: React.RefObject<HTMLButtonElement | null>;
    menuId: string;
  }) => React.ReactNode;
  triggerLabel?: string;
  triggerIcon?: React.ReactNode;
  menuClassName?: string;
}

export function DropdownMenu({
  items,
  align = 'right',
  placement = 'bottom',
  trigger,
  triggerLabel,
  triggerIcon,
  menuClassName = 'w-52',
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const focusItem = (startIndex: number, step: 1 | -1) => {
    const total = items.length;
    if (total === 0) return;
    let idx = startIndex;
    for (let i = 0; i < total; i += 1) {
      const normalized = ((idx % total) + total) % total;
      if (!items[normalized]?.disabled) {
        itemRefs.current[normalized]?.focus();
        return;
      }
      idx += step;
    }
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const activeIdx = itemRefs.current.findIndex(
      (el) => el === document.activeElement
    );
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusItem(activeIdx === -1 ? 0 : activeIdx + 1, 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusItem(activeIdx === -1 ? items.length - 1 : activeIdx - 1, -1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusItem(0, 1);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusItem(items.length - 1, -1);
    }
  };

  const toggle = () => setOpen((prev) => !prev);

  return (
    <div className="relative inline-flex" ref={containerRef}>
      {trigger ? (
        trigger({ isOpen: open, toggle, triggerRef, menuId })
      ) : (
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={toggle}
          className="min-h-[40px] px-3.5 py-2 rounded-xl inline-flex items-center justify-between gap-2 text-xs sm:text-sm font-medium bg-[var(--vs-surface)] text-[var(--vs-ink)] border border-[var(--vs-border)] hover:bg-[var(--vs-surface-subtle)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)]"
        >
          {triggerIcon && <span className="shrink-0">{triggerIcon}</span>}
          <span>{triggerLabel}</span>
          <ChevronDown
            className={`w-4 h-4 text-[var(--vs-ink-muted)] transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      )}

      {open && (
        <div
          id={menuId}
          role="menu"
          onKeyDown={handleMenuKeyDown}
          style={{ boxShadow: 'var(--vs-shadow-popover)' }}
          className={`vs-dropdown-in absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${
            placement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${menuClassName} rounded-2xl bg-[var(--vs-surface-elevated)] border border-[var(--vs-border-strong)] py-1.5 z-40`}
        >
          {items.map((item, idx) => (
            <React.Fragment key={item.id}>
              {item.dividerBefore && (
                <div
                  role="separator"
                  className="my-1 border-t border-[var(--vs-border)]"
                />
              )}
              <button
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`w-full min-h-[38px] px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:bg-[var(--vs-surface-subtle)] ${
                  item.tone === 'danger'
                    ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                    : 'text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)]'
                }`}
              >
                {item.icon && (
                  <span className="shrink-0 flex items-center">{item.icon}</span>
                )}
                <span className="truncate">{item.label}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
