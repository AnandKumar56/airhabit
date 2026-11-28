type ToastKind = "success" | "error" | "info";

let mountListener: (() => void) | null = null;
let mounted = false;

export function registerToastMount(cb: () => void): () => void {
  mountListener = cb;
  return () => {
    if (mountListener === cb) mountListener = null;
  };
}

export function notifyToast(kind: ToastKind, message: string): void {
  if (!mounted) {
    mounted = true;
    mountListener?.();
  }
  void import("sonner").then(({ toast }) => {
    requestAnimationFrame(() => toast[kind](message));
  });
}
