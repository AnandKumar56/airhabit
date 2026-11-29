import { useEffect, useState } from "react";

let interacted = false;
const listeners = new Set<() => void>();
let bound = false;

function markInteracted(): void {
  if (interacted) return;
  interacted = true;
  for (const cb of listeners) cb();
  listeners.clear();
}

function bindFirstInteraction(): void {
  if (bound || interacted || typeof window === "undefined") return;
  bound = true;
  const opts: AddEventListenerOptions = { once: true, passive: true };
  for (const evt of ["scroll", "pointerdown", "keydown", "touchstart"] as const) {
    window.addEventListener(evt, markInteracted, opts);
  }
}

function subscribeInteraction(cb: () => void): () => void {
  if (interacted) {
    cb();
    return () => {};
  }
  bindFirstInteraction();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/**
 * Arms IntersectionObserver only after the first user interaction so below-the-fold chunks never load on boot.
 */
export function useInViewOnce(rootMargin = "160px") {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [armed, setArmed] = useState(() => interacted);
  const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (armed) return;
    return subscribeInteraction(() => setArmed(true));
  }, [armed]);

  useEffect(() => {
    if (!armed || inView || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [armed, inView, node, rootMargin]);

  return { ref: setNode, inView };
}
