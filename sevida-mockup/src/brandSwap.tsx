import { useEffect } from "react";
import { useVersion } from "./version";

/**
 * Version 18: the name on screen is "Sevida", not "Sonata" (menus, tooltips, help text, sign-in text, the audit log, Access).
 * The words are swapped in what the person sees, so Versions 17 and older keep their text and no source string is touched.
 * Not changed: code comments, internal names, and the files a person exports.
 */
const FROM = /Sonata/g;
const TO = "Sevida";
const ATTRS = ["aria-label", "title", "placeholder", "alt"];

const texts = new WeakMap<Text, string>();
const attrs = new WeakMap<Element, Record<string, string>>();

function swapText(t: Text, on: boolean) {
  const cur = t.nodeValue ?? "";
  if (on) {
    if (cur.includes("Sonata")) {
      texts.set(t, cur);
      t.nodeValue = cur.replace(FROM, TO);
    }
  } else {
    const orig = texts.get(t);
    if (orig !== undefined && cur === orig.replace(FROM, TO)) t.nodeValue = orig;
    texts.delete(t);
  }
}

function swapAttrs(el: Element, on: boolean) {
  for (const a of ATTRS) {
    const cur = el.getAttribute(a);
    if (cur === null) continue;
    if (on) {
      if (cur.includes("Sonata")) {
        const saved = attrs.get(el) ?? {};
        saved[a] = cur;
        attrs.set(el, saved);
        el.setAttribute(a, cur.replace(FROM, TO));
      }
    } else {
      const orig = attrs.get(el)?.[a];
      if (orig !== undefined && cur === orig.replace(FROM, TO)) el.setAttribute(a, orig);
    }
  }
  if (!on) attrs.delete(el);
}

function swapTree(root: Node, on: boolean) {
  if (root.nodeType === Node.TEXT_NODE) {
    swapText(root as Text, on);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  if (root instanceof Element) swapAttrs(root, on);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) swapText(n as Text, on);
    else swapAttrs(n as Element, on);
  }
}

export function BrandSwap() {
  const on = useVersion().version.id >= 18;
  useEffect(() => {
    if (!on) return;
    swapTree(document.body, true);
    const mo = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "childList") m.addedNodes.forEach((n) => swapTree(n, true));
        else if (m.type === "characterData") swapText(m.target as Text, true);
        else if (m.type === "attributes") swapAttrs(m.target as Element, true);
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    return () => {
      mo.disconnect();
      swapTree(document.body, false);
    };
  }, [on]);
  return null;
}
