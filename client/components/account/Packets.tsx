"use client";

import { useEffect, useState } from "react";
import { loading } from "@/lib/loading";
import { prepareArt } from "@/lib/bars/art";
import { BAR_BOXES, spriteStyle } from "@/lib/bars/data";
import styles from "./account.module.css";

const SHOWN = [2, 1, 3]; // Salted Caramel, Berry Oat, Mint Chip

/** Three flat packets beside the form. Decoration only: if the art cannot load, the space stays empty. */
export function Packets() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    loading.track(prepareArt()).then(() => { if (live) setReady(true); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return (
    <div className={styles.packets} data-ready={ready} aria-hidden="true">
      {SHOWN.map((i) => <i key={i} className="spr" style={spriteStyle(BAR_BOXES[i], 4)} />)}
    </div>
  );
}
