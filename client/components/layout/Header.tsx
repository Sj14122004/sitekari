"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import { prefersReducedMotion, T } from "@/lib/bars/motion";
import { TYPES } from "@/lib/products";
import { useAuth } from "./AuthProvider";
import { BrandMark } from "./BrandMark";
import styles from "./Header.module.css";
import { MENU } from "./navigation";
import { ProductSearch } from "./ProductSearch";
import { useShop } from "./ShopProvider";

/** Sections with another background than the top of the page. */
const OTHER_COLOURS = ["shop", "range", "contact"];

export function Header() {
  const path = usePathname(), home = path === "/";
  const { user } = useAuth();
  const { entered, cartCount, cartRef } = useShop();
  const [backed, setBacked] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null), pillRef = useRef<HTMLElement>(null), highlightRef = useRef<HTMLSpanElement>(null), badgeRef = useRef<HTMLSpanElement>(null);
  const wasEntered = useRef(entered);

  // The header looks the same all the way down: past the coloured top of the page it brings that colour along.
  useEffect(() => {
    const update = () => setBacked(home
      ? OTHER_COLOURS.some((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= 80)
      : scrollY > 16);
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, [home, path]);

  // the white pill slides to the marked link
  useLayoutEffect(() => {
    const move = () => {
      const link = pillRef.current?.querySelector<HTMLElement>(":scope > [data-on='true']"), highlight = highlightRef.current;
      if (!link || !highlight) return;
      highlight.style.left = `${link.offsetLeft}px`;
      highlight.style.width = `${link.offsetWidth}px`;
    };
    move();
    document.fonts.ready.then(move);
    addEventListener("resize", move);
    return () => removeEventListener("resize", move);
  }, [path]);

  // the header drops in when the intro ends
  useLayoutEffect(() => {
    if (!entered || wasEntered.current) return;
    wasEntered.current = true;
    if (prefersReducedMotion()) return;
    navRef.current?.animate([{ transform: "translateY(-110%)" }, { transform: "translateY(0)" }], { duration: T.enterNav, easing: "cubic-bezier(.22,.9,.24,1)" });
  }, [entered]);

  useEffect(() => {
    if (!cartCount) return;
    badgeRef.current?.animate([{ transform: "scale(1.5)" }, { transform: "scale(1)" }], { duration: prefersReducedMotion() ? 0 : 350, easing: "cubic-bezier(.22,.9,.24,1)" });
  }, [cartCount]);

  useEffect(() => {
    if (!menuOpen) return;
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    addEventListener("keydown", escape);
    return () => removeEventListener("keydown", escape);
  }, [menuOpen]);

  const toTop = () => { if (home) scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" }); };
  return (
    <header ref={navRef} className={`nav${entered ? "" : " pre"}${backed ? " backed" : ""}`} id="nav">
      <Link className="brand" href="/" onClick={toTop} aria-label={`${site.name} home`}>
        <BrandMark />
        <span>{site.name.toUpperCase()}</span>
      </Link>
      <nav ref={pillRef} className="pill" id="pill" aria-label="Main menu">
        <span ref={highlightRef} className="hl" id="hl" hidden={!MENU.some(({ href }) => href === path)} />
        {MENU.map(({ href, label }) => {
          const on = href === path;
          const link = <Link className={on ? "on" : undefined} aria-current={on ? "page" : undefined} href={href} onClick={href === "/" ? toTop : undefined}>{label}</Link>;
          if (href !== "/shop") return <span key={href} data-on={on}>{link}</span>;
          return (
            <span
              key={href}
              data-on={on}
              className={styles.drop}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setMenuOpen(true); }}
              onPointerLeave={() => setMenuOpen(false)}
              onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMenuOpen(false); }}
            >
              {link}
              <button type="button" className={styles.chevron} aria-label="Show product types" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
                <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 4l4 4 4-4" /></svg>
              </button>
              {menuOpen && (
                <div className={styles.menu}>
                  <ul>
                    {TYPES.map(({ id, label: name }) => (
                      <li key={id}><Link className={styles.item} href={`/shop?type=${id}`} onClick={() => setMenuOpen(false)}>{name}</Link></li>
                    ))}
                  </ul>
                </div>
              )}
            </span>
          );
        })}
      </nav>
      <div className="acts">
        <ProductSearch />
        <Link ref={cartRef} className="chip ic" href="/cart" aria-label={`Your cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10h18l-1.8 9.2a2 2 0 0 1-2 1.8H6.8a2 2 0 0 1-2-1.8z" /><path d="m8 10 3-6M16 10l-3-6M9 14v3M12 14v3M15 14v3" /></svg>
          <span ref={badgeRef} className={`badge${cartCount ? " on" : ""}`} id="badge">{cartCount}</span>
        </Link>
        <Link className="cta" href={user ? "/profile" : "/login"} aria-label={user ? "My Profile" : "Login / Sign Up"}>
          <span className={styles.long}>{user ? "My Profile" : "Login / Sign Up"}</span>
          <span className={styles.short}>{user ? "Profile" : "Login"}</span>
        </Link>
      </div>
    </header>
  );
}
