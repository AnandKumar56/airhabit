export function scheduleIdleTask(fn: () => void): { id: number; idle: boolean } {
  if (typeof requestIdleCallback === "function") {
    return { id: requestIdleCallback(fn, { timeout: 200 }), idle: true };
  }
  return { id: window.setTimeout(fn, 0), idle: false };
}

export function cancelIdleTask(handle: { id: number; idle: boolean }): void {
  if (handle.idle && typeof cancelIdleCallback === "function") cancelIdleCallback(handle.id);
  else clearTimeout(handle.id);
}
