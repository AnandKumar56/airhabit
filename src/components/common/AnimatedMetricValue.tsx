interface AnimatedMetricValueProps {
  value: number;
}

/**
 * Lightweight zero-reflow metric readout using tabular numerals and GPU opacity transition.
 */
export function AnimatedMetricValue({ value }: AnimatedMetricValueProps) {
  return (
    <span key={value} className="metric-reveal inline-block tabular-nums">
      {value}
    </span>
  );
}
