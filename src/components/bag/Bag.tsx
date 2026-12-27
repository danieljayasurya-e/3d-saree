"use client";

import { useEffect, useRef, useState } from "react";
import { bag } from "@/content/site";
import { countItems, formatPrice, MAX_EACH, setQuantity, subtotal, useBag, type BagLine } from "@/lib/bag";
import { findMix, type Mix } from "@/lib/mix";
import { setScrollLocked } from "@/lib/scroll";
import { useScrap } from "@/lib/scrap";

function Line({ line, mix }: { line: BagLine; mix: Mix }) {
  const { name } = mix;
  const scrap = useScrap(mix);
  return (
    <li className="bag-line">
      <div className="bag-scrap" style={{ backgroundColor: mix.silk.warp, backgroundImage: scrap && `url("${scrap}")` }} />
      <div>
        <h3>{name}</h3>
        <p>{formatPrice(mix.price)}</p>
        <div className="bag-quantity" role="group" aria-label={`Quantity of ${name}`}>
          <button type="button" aria-label="One fewer" onClick={() => line.quantity > 1 && setQuantity(line.id, line.quantity - 1)} aria-disabled={line.quantity === 1}>
            −
          </button>
          <output>{line.quantity}</output>
          <button type="button" aria-label="One more" onClick={() => line.quantity < MAX_EACH && setQuantity(line.id, line.quantity + 1)} aria-disabled={line.quantity === MAX_EACH}>
            +
          </button>
          <button
            type="button"
            className="bag-remove"
            aria-label={`Remove ${name}`}
            onClick={(event) => {
              // This line is about to go, so the keyboard needs somewhere else to be.
              event.currentTarget.closest("dialog")?.querySelector<HTMLElement>(".bag-close")?.focus();
              setQuantity(line.id, 0);
            }}
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}

export function Bag() {
  const lines = useBag();
  const count = countItems(lines);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    setScrollLocked(true);
    return () => setScrollLocked(false);
  }, [open]);

  const close = () => dialog.current?.close();
  const onClosed = () => {
    setOpen(false);
    setAsked(false);
  };

  return (
    <>
      <button type="button" className="bag-open" aria-haspopup="dialog" aria-label={`Bag, ${count} ${count === 1 ? "saree" : "sarees"}`} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8h16l-1.2 12.5H5.2zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" />
        </svg>
        {count > 0 && (
          <span key={count} className="bag-count" aria-hidden="true">
            {count}
          </span>
        )}
      </button>
      <dialog ref={dialog} className="bag" aria-label="Your bag" onClose={onClosed} onClick={(event) => event.target === dialog.current && close()}>
        <div className="bag-sheet" data-lenis-prevent>
          <header>
            <h2>Your bag</h2>
            <button type="button" className="bag-close" onClick={close}>
              Close
            </button>
          </header>
          {lines.length === 0 ? (
            <p className="bag-empty">{bag.empty}</p>
          ) : (
            <>
              <ul>
                {lines.map((line) => {
                  const mix = findMix(line.id);
                  return mix && <Line key={line.id} line={line} mix={mix} />;
                })}
              </ul>
              <div className="bag-total">
                <p>
                  Subtotal <strong>{formatPrice(subtotal(lines))}</strong>
                </p>
                {bag.checkoutUrl ? (
                  <a className="button" href={bag.checkoutUrl}>
                    Checkout
                  </a>
                ) : (
                  <button type="button" className="button" onClick={() => setAsked(true)}>
                    Checkout
                  </button>
                )}
                <p role="status">{asked && bag.checkoutMissing}</p>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
