import { Suspense, type ReactNode } from "react";

export function SectionSkeleton({ heightClass }: { heightClass: string }) {
  return (
    <div
      aria-busy="true"
      className={`surface-card ${heightClass} animate-pulse bg-[#EFECE4]/60 p-4 sm:p-6 lg:p-8`}
    />
  );
}

interface GatedLazyPanelProps {
  gateRef: (node: HTMLDivElement | null) => void;
  ready: boolean;
  heightClass: string;
  children: ReactNode;
}

export function GatedLazyPanel({ gateRef, ready, heightClass, children }: GatedLazyPanelProps) {
  return (
    <div ref={gateRef} className={heightClass}>
      {ready ? (
        <Suspense fallback={<SectionSkeleton heightClass={heightClass} />}>{children}</Suspense>
      ) : (
        <SectionSkeleton heightClass={heightClass} />
      )}
    </div>
  );
}
