"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FLAVOURS } from "@/lib/bars/data";
import { findProducts, SHOW_PRODUCT } from "@/lib/product-search";
import styles from "./Header.module.css";

/** Finds a product by its name, type or an ingredient. */
export function ProductSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null), buttonRef = useRef<HTMLButtonElement>(null), panelId = useId();
  const found = findProducts({ text: query });

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); buttonRef.current?.focus(); } };
    addEventListener("pointerdown", outside);
    addEventListener("keydown", escape);
    return () => { removeEventListener("pointerdown", outside); removeEventListener("keydown", escape); };
  }, [open]);

  function pick(id: string) {
    setOpen(false);
    setQuery("");
    dispatchEvent(new Event(SHOW_PRODUCT));
    router.push(`/shop#${id}`);
  }
  return (
    <div ref={rootRef} className={styles.search}>
      <button ref={buttonRef} type="button" className="chip ic" aria-label="Search products" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
      </button>
      {open && (
        <form id={panelId} role="search" className={styles.panel} onSubmit={(e) => { e.preventDefault(); if (found[0]) pick(found[0].id); }}>
          <input autoFocus type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products" aria-label="Search products" maxLength={60} />
          {found.length ? (
            <ul>
              {found.map(({ id, name, flavour, note }) => (
                <li key={id}>
                  <button type="button" className={styles.item} onClick={() => pick(id)}>
                    <i style={{ background: FLAVOURS[flavour].colour }} />
                    <span>{name}<small>{note}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p role="status">No product matches “{query.trim()}”. Try protein, cocoa or mint.</p>}
        </form>
      )}
    </div>
  );
}
