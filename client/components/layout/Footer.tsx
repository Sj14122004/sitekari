"use client";

import Link from "next/link";
import { mailHref, site, telHref } from "@/config/site";
import { useAuth } from "./AuthProvider";
import { BrandMark } from "./BrandMark";
import styles from "./Footer.module.css";
import { MENU } from "./navigation";

export function Footer() {
  const { user } = useAuth();
  return (
    <footer className={styles.footer}>
      <div className={styles.columns}>
        <div className={styles.brand}>
          <span className="brand"><BrandMark /><span>{site.name.toUpperCase()}</span></span>
          <p>{site.description}</p>
        </div>
        <nav aria-label="Footer">
          <h2>Explore</h2>
          <ul>
            {MENU.map(({ href, label }) => <li key={href}><Link href={href}>{label}</Link></li>)}
            {user ? <li><Link href="/profile">My Profile</Link></li> : <><li><Link href="/login">Login</Link></li><li><Link href="/signup">Sign Up</Link></li></>}
          </ul>
        </nav>
        <div>
          <h2>Contact</h2>
          <ul>
            <li><a href={mailHref}>{site.email}</a></li>
            <li><a href={telHref}>{site.phone}</a></li>
            <li>{site.location}</li>
            <li>{site.hours}</li>
          </ul>
        </div>
        <div>
          <h2>Follow us</h2>
          <ul>{site.social.map(({ label, href }) => <li key={label}><a href={href}>{label}</a></li>)}</ul>
        </div>
      </div>
      <p className={styles.copyright}>© {new Date().getFullYear()} {site.name}</p>
    </footer>
  );
}
