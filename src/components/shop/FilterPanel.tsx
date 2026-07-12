"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { motion, AnimatePresence } from "motion/react";
import { HiChevronDown } from "react-icons/hi2";
import type { Filters } from "./ShopClient";
import type { Category, ProductColor, ProductTag } from "@/lib/types";
import { cn, formatPrice } from "@/lib/utils";

/**
 * Facets arrive as props. A client component cannot query Postgres, so the
 * server page derives these from the live catalogue and passes them down —
 * which also means the filters now reflect what is actually in stock, rather
 * than a hardcoded list that could drift from reality.
 */
export interface Facets {
  categories: Category[];
  tags: ProductTag[];
  brands: string[];
  colors: ProductColor[];
  sizes: string[];
  priceBounds: { min: number; max: number };
}

interface Props {
  filters: Filters;
  setFilters: Dispatch<SetStateAction<Filters>>;
  onClear: () => void;
  activeCount: number;
  facets: Facets;
}

export default function FilterPanel({
  filters,
  setFilters,
  onClear,
  activeCount,
  facets,
}: Props) {
  const {
    categories: CATEGORIES,
    tags: ALL_TAGS,
    brands: ALL_BRANDS,
    colors: ALL_COLORS,
    sizes: ALL_SIZES,
    priceBounds: PRICE_BOUNDS,
  } = facets;
  const toggle = <K extends keyof Filters>(key: K, value: string) =>
    setFilters((f) => {
      const arr = f[key] as string[];
      return {
        ...f,
        [key]: arr.includes(value)
          ? arr.filter((v) => v !== value)
          : [...arr, value],
      };
    });

  return (
    <div className="flex flex-col gap-1">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-sans-luxe text-[11px] uppercase tracking-luxe text-gold">
          Refine
        </span>
        {activeCount > 0 && (
          <button
            onClick={onClear}
            className="font-sans-luxe text-[10px] uppercase tracking-wide-luxe text-mist underline-offset-2 hover:text-cream hover:underline"
          >
            Clear ({activeCount})
          </button>
        )}
      </div>

      <Group title="Category">
        <div className="flex flex-col gap-2.5">
          {CATEGORIES.map((c) => (
            <Check
              key={c}
              label={c}
              checked={filters.categories.includes(c)}
              onChange={() => toggle("categories", c)}
            />
          ))}
        </div>
      </Group>

      <Group title="Collection">
        <div className="flex flex-wrap gap-2">
          {ALL_TAGS.map((t) => (
            <Pill
              key={t}
              label={t}
              active={filters.tags.includes(t)}
              onClick={() => toggle("tags", t)}
            />
          ))}
        </div>
      </Group>

      <Group title="Size">
        <div className="flex flex-wrap gap-2">
          {ALL_SIZES.map((s) => (
            <button
              key={s}
              onClick={() => toggle("sizes", s)}
              className={cn(
                "min-w-10 rounded-md border px-2.5 py-1.5 font-sans-luxe text-[11px] transition-colors",
                filters.sizes.includes(s)
                  ? "border-gold bg-gold text-noir"
                  : "border-white/15 text-cream hover:border-cream",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </Group>

      <Group title="Colour">
        <div className="flex flex-wrap gap-2.5">
          {ALL_COLORS.map((c) => (
            <button
              key={c.name}
              onClick={() => toggle("colors", c.name)}
              title={c.name}
              aria-label={c.name}
              className={cn(
                "h-7 w-7 rounded-full ring-1 ring-white/20 transition-all",
                filters.colors.includes(c.name) &&
                  "ring-2 ring-gold ring-offset-2 ring-offset-noir",
              )}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
      </Group>

      <Group title="Price">
        <div className="flex flex-col gap-3">
          <input
            type="range"
            min={PRICE_BOUNDS.min}
            max={PRICE_BOUNDS.max}
            step={10}
            value={filters.maxPrice}
            onChange={(e) =>
              setFilters((f) => ({ ...f, maxPrice: Number(e.target.value) }))
            }
            aria-label="Maximum price"
            aria-valuetext={`Up to ${formatPrice(filters.maxPrice)}`}
            className="accent-gold"
          />
          <div className="flex justify-between font-sans-luxe text-[11px] text-mist">
            <span>{formatPrice(PRICE_BOUNDS.min)}</span>
            <span className="text-cream">
              Up to {formatPrice(filters.maxPrice)}
            </span>
          </div>
        </div>
      </Group>

      <Group title="Brand">
        <div className="flex flex-col gap-2.5">
          {ALL_BRANDS.map((b) => (
            <Check
              key={b}
              label={b}
              checked={filters.brands.includes(b)}
              onChange={() => toggle("brands", b)}
            />
          ))}
        </div>
      </Group>

      <Group title="Availability" defaultOpen={false}>
        <Check
          label="In stock only"
          checked={filters.inStockOnly}
          onChange={() =>
            setFilters((f) => ({ ...f, inStockOnly: !f.inStockOnly }))
          }
        />
      </Group>
    </div>
  );
}

function Group({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-white/8 py-4">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between"
      >
        <span className="font-sans-luxe text-xs uppercase tracking-wide-luxe text-cream">
          {title}
        </span>
        <HiChevronDown
          className={cn(
            "text-ash transition-transform",
            open && "rotate-180 text-gold",
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="pt-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="group flex cursor-pointer items-center gap-3">
      <span
        className={cn(
          "grid h-4 w-4 place-items-center rounded-sm border transition-colors",
          checked ? "border-gold bg-gold" : "border-white/30 group-hover:border-cream",
        )}
      >
        {checked && (
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
            <path
              d="M2 6l3 3 5-6"
              stroke="#060708"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
      <span className="font-body text-sm text-fog transition-colors group-hover:text-cream">
        {label}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
    </label>
  );
}

function Pill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1.5 font-sans-luxe text-[10px] uppercase tracking-wide-luxe transition-colors",
        active
          ? "border-gold bg-gold text-noir"
          : "border-white/15 text-fog hover:border-cream hover:text-cream",
      )}
    >
      {label}
    </button>
  );
}
