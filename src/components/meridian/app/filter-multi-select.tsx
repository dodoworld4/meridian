"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface FilterMultiSelectProps {
  label: string;
  icon?: React.ReactNode;
  options: string[];
  selected: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  /** max height class for the option list */
  maxHeightClass?: string;
  disabled?: boolean;
}

/**
 * SDR-grade multi-select dropdown used by the campaign wizard.
 * Renders a trigger button (icon + label + count) and a scrollable,
 * checkbox-style option list in a popover. Keyboard + screen-reader safe.
 */
export function FilterMultiSelect({
  label,
  icon,
  options,
  selected,
  onChange,
  placeholder = "Any",
  maxHeightClass = "max-h-64",
  disabled,
}: FilterMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const count = selected.length;

  function toggle(value: string) {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  }

  return (
    <div className="space-y-1.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-label={`${label} filter — ${count} selected`}
            disabled={disabled}
            className={cn(
              "flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-ink/5 px-3 text-left text-sm transition-colors",
              "focus-visible:outline-2 focus-visible:outline-ring",
              count > 0 ? "border-goldline" : "border-line2",
              "hover:border-goldline disabled:cursor-not-allowed disabled:opacity-50"
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {icon ? <span className="flex-none text-gold">{icon}</span> : null}
              <span className={cn("flex-none text-inkfaint", count > 0 && "text-inkmuted")}>{label}</span>
              {count > 0 ? (
                <span className="min-w-0 truncate rounded-full border border-goldline/60 bg-goldsoft px-2 py-0.5 text-[11px] font-medium text-gold">
                  {count} selected
                </span>
              ) : (
                <span className="min-w-0 truncate text-inkfaint/70">{placeholder}</span>
              )}
            </span>
            {count > 0 ? (
              <ChevronsUpDown className="h-3.5 w-3.5 flex-none text-inkfaint" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 flex-none text-inkfaint" />
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(360px,calc(100vw-2rem))] p-0">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="mono-label">{label}</span>
            {count > 0 && (
              <button
                type="button"
                className="text-[11px] text-inkfaint underline-offset-2 hover:text-gold hover:underline"
                onClick={() => onChange([])}
              >
                Clear all
              </button>
            )}
          </div>
          <div role="listbox" aria-multiselectable="true" aria-label={label} className={cn("overflow-y-auto p-1.5", maxHeightClass)}>
            {[...new Set([...options, ...selected])].map((opt) => {
              const active = selected.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => toggle(opt)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-goldsoft/60 focus-visible:outline-2 focus-visible:outline-ring",
                    active && "bg-goldsoft/40"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded border",
                      active ? "border-gold bg-gold text-ink" : "border-line2"
                    )}
                  >
                    {active && <Check className="h-3 w-3" />}
                  </span>
                  <span className={cn("leading-snug", active ? "text-gold" : "text-inkmuted")}>{opt}</span>
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
