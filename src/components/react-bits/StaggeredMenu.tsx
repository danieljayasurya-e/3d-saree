"use client";

// Adapted from React Bits "Staggered Menu" (reactbits.dev), (c) 2026 David Haz, MIT + Commons Clause.
// Kept: coloured sheets that slide in ahead of the panel, then the links. Changed: a native modal
// dialog handles focus, Esc and the inert page behind; numbering, socials and logo are gone.
import { useEffect, useRef, type MouseEvent } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

gsap.registerPlugin(useGSAP);

export interface MenuLink {
  readonly label: string;
  readonly href: string;
}

interface StaggeredMenuProps {
  readonly open: boolean;
  readonly links: readonly MenuLink[];
  readonly note: string;
  readonly onClose: () => void;
  /** Called once the menu has closed, so the page can scroll again. */
  readonly onNavigate: (href: string) => void;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function StaggeredMenu({ open, links, note, onClose, onNavigate }: StaggeredMenuProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const destination = useRef<string | null>(null);

  useGSAP(
    () => {
      const element = dialog.current;
      if (!element) return;
      const speed = reducedMotion() ? 0 : 1;
      if (open) {
        element.showModal();
        gsap
          .timeline()
          .fromTo(".menu-sheet", { xPercent: 100 }, { xPercent: 0, duration: 0.7 * speed, ease: "power4.out", stagger: 0.08 * speed })
          .fromTo(
            ".menu-word",
            { yPercent: 115, scaleX: 0.7 },
            { yPercent: 0, scaleX: 1, duration: 0.9 * speed, ease: "expo.out", stagger: 0.08 * speed },
            0.25 * speed,
          )
          .fromTo(".menu-note", { opacity: 0 }, { opacity: 1, duration: 0.4 * speed }, 0.55 * speed);
      } else if (element.open) {
        gsap.to(".menu-sheet", {
          xPercent: 100,
          duration: 0.4 * speed,
          ease: "power3.in",
          stagger: { each: 0.05 * speed, from: "end" },
          onComplete: () => element.close(),
        });
      }
    },
    { dependencies: [open], scope: dialog },
  );

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    // Esc: play the closing animation instead of vanishing.
    const onCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    const onClosed = () => {
      // Browsers may force-close on a repeated Esc, so keep React in step.
      onClose();
      const href = destination.current;
      destination.current = null;
      if (href) onNavigate(href);
    };
    element.addEventListener("cancel", onCancel);
    element.addEventListener("close", onClosed);
    return () => {
      element.removeEventListener("cancel", onCancel);
      element.removeEventListener("close", onClosed);
    };
  }, [onClose, onNavigate]);

  const follow = (event: MouseEvent, href: string) => {
    event.preventDefault();
    event.stopPropagation();
    destination.current = href;
    onClose();
  };

  return (
    <dialog ref={dialog} className="menu" aria-label="Menu">
      <div className="menu-sheet bg-rani" aria-hidden="true" />
      <div className="menu-sheet bg-peacock" aria-hidden="true" />
      <div className="menu-sheet menu-panel" data-lenis-prevent>
        <button type="button" className="menu-close" onClick={onClose}>
          Close
        </button>
        <nav aria-label="Main">
          <ul>
            {links.map((link) => (
              <li key={link.href}>
                <a href={link.href} onClick={(event) => follow(event, link.href)}>
                  <span className="menu-word">{link.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className="menu-note">{note}</p>
      </div>
    </dialog>
  );
}
