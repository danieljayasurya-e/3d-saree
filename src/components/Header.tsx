"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { countItems, useBag } from "@/lib/bag";
import { nextHeaderState } from "@/lib/header-state";
import { scrollToSection, setScrollLocked } from "@/lib/scroll";
import { Bag } from "./bag/Bag";
import { StaggeredMenu } from "./react-bits/StaggeredMenu";

/** The menu's own unlock may not have run yet, and a locked page cannot scroll. */
function goTo(hash: string) {
  setScrollLocked(false);
  scrollToSection(hash);
}

/** The rest live in the menu, so the header stays quiet. */
const INLINE_LINKS = 4;
const AT_TOP = { hidden: false, compact: false, y: 0 };

export function Header() {
  const latest = useRef(AT_TOP);
  const [header, setHeader] = useState(AT_TOP);
  const [menuOpen, setMenuOpen] = useState(false);
  const count = countItems(useBag());
  const [seenCount, setSeenCount] = useState(count);
  // Something just landed in the bag: keep the header out so it can be opened.
  if (count !== seenCount) {
    setSeenCount(count);
    setHeader({ ...header, hidden: false });
  }

  useEffect(() => {
    const onScroll = () => {
      const previous = latest.current;
      const next = nextHeaderState(previous, window.scrollY);
      latest.current = next;
      // Scroll events are frequent; render only when the header actually looks different.
      if (next.hidden !== previous.hidden || next.compact !== previous.compact) setHeader(next);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    setScrollLocked(true);
    return () => setScrollLocked(false);
  }, [menuOpen]);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <>
      <header className="header" data-hidden={header.hidden || undefined} data-compact={header.compact || undefined}>
        <a href="#top" className="brand" aria-label={`${site.mark} ${site.name}, back to top`}>
          <span className="brand-mark" lang="ta" aria-hidden="true">
            {site.mark}
          </span>
          <span>{site.name}</span>
        </a>
        <nav className="header-links" aria-label="Sections">
          {site.links.slice(0, INLINE_LINKS).map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
        <Bag />
        <button type="button" className="menu-open" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}>
          Menu
        </button>
      </header>
      <StaggeredMenu
        open={menuOpen}
        links={site.links}
        note={site.menuNote}
        onClose={closeMenu}
        onNavigate={goTo}
      />
    </>
  );
}
