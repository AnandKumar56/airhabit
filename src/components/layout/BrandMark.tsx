import { motion, useReducedMotion } from "motion/react";

interface BrandMarkProps {
  accentColor?: string;
}

export function BrandMark({ accentColor = "#1E6B4F" }: BrandMarkProps) {
  const reduced = useReducedMotion();

  return (
    <motion.svg
      width="30"
      height="30"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      initial={reduced ? undefined : { opacity: 0, scale: 0.94 }}
      animate={reduced ? undefined : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="shrink-0"
    >
      <rect x="3" y="3" width="26" height="26" rx="7" fill="#EFECE4" stroke="#E2DFD7" strokeWidth="1.25" />
      <path d="M9.5 22.5L15.4 9.5C15.7 8.8 16.3 8.8 16.6 9.5L22.5 22.5" stroke="#141615" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.5 18.2C12.8 15.8 17.5 16.2 22.2 13.4" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12.2 21.8C15.1 20.1 18.4 20.3 21.6 18.2" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.72" />
      <circle cx="22.4" cy="10.2" r="1.4" fill={accentColor} />
    </motion.svg>
  );
}
