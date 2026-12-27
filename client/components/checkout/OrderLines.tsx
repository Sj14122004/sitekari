import type { CSSProperties } from "react";
import { ProductView } from "@/components/shop/ProductView";
import { FLAVOURS } from "@/lib/bars/data";
import { findProduct, money } from "@/lib/products";
import styles from "./checkout.module.css";

export interface Line { id: string; name: string; quantity: number; price: number }

export function OrderLines({ lines, total }: { lines: Line[]; total: number }) {
  return (
    <div className={styles.lines}>
      <ul>
        {lines.map(({ id, name, quantity, price }, i) => {
          const product = findProduct(id), pictures = product?.flavours?.map((f) => `bars-${f}`) ?? (product ? [id] : []);
          return (
            <li key={id}>
              <span className={styles.pictures} style={{ "--c": FLAVOURS[product?.flavour ?? 1].colour } as CSSProperties}>
                {pictures.map((picture, n) => <ProductView key={n} id={picture} order={i} className={styles.view} />)}
              </span>
              <span className={styles.name}><strong>{name}</strong>{product?.flavours && <small>{product.note}</small>}<small>Quantity {quantity}</small></span>
              <span className={styles.price}>{money(price * quantity)}</span>
            </li>
          );
        })}
      </ul>
      <p className={styles.total}><span>Total</span><span className="disp">{money(total)}</span></p>
    </div>
  );
}
