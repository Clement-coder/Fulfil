"use client";

import { useState } from "react";
import s from "./landing.module.css";
import { Icon } from "../icons";
import { cx, vars } from "./ui";

export default function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className={s.faqList}>
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.q} className={cx(s.faqItem, isOpen && s.faqItemOpen)} style={vars({ "--i": i })}>
            <h3 className={s.faqQ}>
              <button
                type="button"
                id={`faq-q-${i}`}
                aria-expanded={isOpen}
                aria-controls={`faq-a-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <span className={s.faqNum}>{String(i + 1).padStart(2, "0")}</span>
                <span className={s.faqText}>{item.q}</span>
                <span className={s.faqToggle} aria-hidden="true">
                  <Icon name="plus" strokeWidth={2} />
                </span>
              </button>
            </h3>
            <div id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className={s.faqA} inert={!isOpen}>
              <div className={s.faqAInner}>
                <p>{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
