import type { ReactNode } from "react";
import styles from "./account.module.css";
import { Packets } from "./Packets";

/** `fit` keeps everything on the first screen, so only the footer is below it.
 * Shared look of the login, sign up, password, account and error pages: big title on the left, a card on the right. */
export function AccountScreen({ title, text, fit, children }: { title: string; text: string; fit?: boolean; children: ReactNode }) {
  return (
    <main className={fit ? `${styles.page} ${styles.fit}` : styles.page}>
      <div className="rings" />
      <div className={styles.grid}>
        <div className={styles.intro}>
          <h1 className="disp">{title}</h1>
          <p>{text}</p>
          <Packets />
        </div>
        <div className={styles.card}>{children}</div>
      </div>
    </main>
  );
}
