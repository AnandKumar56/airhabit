/**
 * @fileoverview Polite ARIA live status announcer notifying screen readers of
 * asynchronous city telemetry changes, language switches, and plan updates.
 */

interface LiveStatusAnnouncerProps {
  message: string;
}

/** Visually hidden live status region announced politely by assistive technology. */
export function LiveStatusAnnouncer({ message }: LiveStatusAnnouncerProps) {
  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}
