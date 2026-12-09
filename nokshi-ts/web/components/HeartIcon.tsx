'use client';

import { motion } from 'framer-motion';

type HeartIconProps = {
  filled?: boolean;
  className?: string;
  strokeWidth?: number;
  animated?: boolean;
  label?: string;
};

export default function HeartIcon({
  filled = false,
  className = 'h-4 w-4',
  strokeWidth = 1.8,
  animated = true,
  label,
}: HeartIconProps) {
  const pathElement = (
    <path d="M12 20.5s-7-4.35-9.33-9.02C1.27 8.67 2.86 5 6.5 5c2.04 0 3.75 1.07 4.72 2.66a.9.9 0 0 0 1.56 0C13.75 6.07 15.46 5 17.5 5c3.64 0 5.23 3.67 3.83 6.48C19 16.15 12 20.5 12 20.5z" />
  );

  return (
    <span className="inline-flex items-center justify-center">
      <svg
        viewBox="0 0 24 24"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden={!label}
        role={label ? 'img' : undefined}
        aria-label={label}
        className={className}
      >
        {animated ? (
          <motion.g
            key={filled ? 'filled' : 'outline'}
            initial={{ scale: filled ? 0.72 : 0.92 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 450, damping: 20 }}
            style={{ transformOrigin: '12px 12px' }}
          >
            {pathElement}
          </motion.g>
        ) : (
          pathElement
        )}
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}