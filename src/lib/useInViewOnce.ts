import { useEffect, useState } from "react";

/**
 * Observes a mounted DOM node after initial layout settles and flips `inView` once when within `rootMargin`.
 */
export function useInViewOnce(rootMargin = "120px") {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(
    () => typeof IntersectionObserver === "undefined"
  );

  useEffect(() => {
    if (inView || !node || typeof IntersectionObserver === "undefined") return;
    let observer: IntersectionObserver | null = null;
    const rafId = requestAnimationFrame(() => {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setInView(true);
            observer?.disconnect();
          }
        },
        { rootMargin }
      );
      observer.observe(node);
    });
    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [inView, node, rootMargin]);

  return { ref: setNode, inView };
}
