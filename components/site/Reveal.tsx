"use client";

import { useEffect } from "react";

/**
 * Section entrances. Elements marked data-reveal (one element) or
 * data-reveal-group (its children, staggered) start a little low and
 * transparent and settle as they come into view; globals.css holds the
 * motion, gated on html[data-reveal] so nothing is hidden before this runs
 * or where it does not. Anything already on screen is marked in the same
 * tick, so there is no flash on load. Mounted by the homepage and the top
 * of the agencies page (its long-form guide does not animate); the gate is
 * removed again when it unmounts.
 *
 * Text-only banners (data-banner) are the one exception to the settle:
 * the whole banner, background and words, slides in from the right, once,
 * as it enters the screen. A banner waiting off to the right cannot be
 * watched itself, so its parent is: a banner opens its parent (the
 * statement opens its stack of sheets), so the parent's top edge is
 * where the banner will be. The parent also clips the slide, so the page
 * never scrolls sideways (globals.css).
 */
export function Reveal() {
  useEffect(() => {
    const html = document.documentElement;
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>(
        "[data-reveal], [data-reveal-group]",
      ),
    );
    const banners = Array.from(
      document.querySelectorAll<HTMLElement>("[data-banner]"),
    );
    if (targets.length === 0 && banners.length === 0) return;
    const show = (el: Element) => el.classList.add("is-in");
    const vh = window.innerHeight;
    const pending: HTMLElement[] = [];
    for (const el of targets) {
      const top = el.getBoundingClientRect().top;
      if (top < vh * 0.92) show(el);
      else pending.push(el);
    }
    // Banners: read before the gate moves them. One already on screen, or
    // scrolled past, is simply there.
    const waiting = new Map<Element, HTMLElement>();
    for (const banner of banners) {
      const track = banner.parentElement;
      if (!track || banner.getBoundingClientRect().top < vh * 0.9) show(banner);
      else waiting.set(track, banner);
    }
    html.dataset.reveal = "ready";
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            show(entry.target);
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.1 },
    );
    pending.forEach((el) => observer.observe(el));
    // A banner starts as its top edge clears the bottom tenth of the
    // screen, and only ever once.
    const bannerObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const banner = waiting.get(entry.target);
          if (!banner || !entry.isIntersecting) continue;
          show(banner);
          waiting.delete(entry.target);
          bannerObserver.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0 },
    );
    waiting.forEach((_, track) => bannerObserver.observe(track));
    // Printing never scrolls, so show everything before the page prints.
    const showAll = () => {
      pending.forEach(show);
      waiting.forEach(show);
      observer.disconnect();
      bannerObserver.disconnect();
    };
    window.addEventListener("beforeprint", showAll);
    return () => {
      window.removeEventListener("beforeprint", showAll);
      observer.disconnect();
      bannerObserver.disconnect();
      delete html.dataset.reveal;
    };
  }, []);
  return null;
}
