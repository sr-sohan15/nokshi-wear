'use client';

import { motion, useReducedMotion, type Variants } from 'framer-motion';
import type { ReactNode } from 'react';

type Direction = 'up' | 'down' | 'left' | 'right' | 'none';
type Preset = 'editorial' | 'snappy' | 'zoom' | 'blur';
type TagName = 'div' | 'section' | 'article' | 'header' | 'footer' | 'li' | 'span';

type RevealProps = {
  children: ReactNode;
  as?: TagName;
  preset?: Preset;
  delay?: number;
  duration?: number;
  direction?: Direction;
  distance?: number;
  scale?: number;
  blur?: boolean;
  once?: boolean;
  amount?: number | 'some' | 'all';
  margin?: string;
  className?: string;
};

const EASE_MAP: Record<Preset, [number, number, number, number]> = {
  editorial: [0.22, 1, 0.36, 1],
  snappy: [0.16, 1, 0.3, 1],
  zoom: [0.2, 0.9, 0.3, 1],
  blur: [0.22, 1, 0.36, 1],
};

export default function Reveal({
  children,
  as = 'div',
  preset = 'editorial',
  delay = 0,
  duration = 0.55,
  direction = 'up',
  distance = 20,
  scale,
  blur = false,
  once = true,
  amount = 0.12,
  margin = '0px 0px -24px 0px',
  className,
}: RevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    const StaticTag = as;
    return <StaticTag className={className}>{children}</StaticTag>;
  }

  const effectiveScale = scale ?? (preset === 'zoom' ? 0.95 : 1);
  const useBlur = blur || preset === 'blur';

  const offset = {
    up: { x: 0, y: distance },
    down: { x: 0, y: -distance },
    left: { x: distance, y: 0 },
    right: { x: -distance, y: 0 },
    none: { x: 0, y: 0 },
  }[direction];

  const MotionTag = motion[as];

  return (
    <MotionTag
      className={className}
      initial={{
        opacity: 0,
        x: offset.x,
        y: offset.y,
        scale: effectiveScale,
        ...(useBlur ? { filter: 'blur(6px)' } : {}),
      }}
      whileInView={{
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
        ...(useBlur ? { filter: 'blur(0px)' } : {}),
      }}
      viewport={{ once, amount, margin }}
      transition={{
        duration: preset === 'snappy' && duration === 0.55 ? 0.38 : duration,
        delay,
        ease: EASE_MAP[preset],
      }}
    >
      {children}
    </MotionTag>
  );
}

/** একসাথে একাধিক কার্ড বা আইটেমকে অটো-স্ট্যাগার অ্যানিমেশনে দেখানোর জন্য */
export function RevealGroup({
  children,
  stagger = 0.06,
  delayChildren = 0.04,
  once = true,
  amount = 0.1,
  className,
}: {
  children: ReactNode;
  stagger?: number;
  delayChildren?: number;
  once?: boolean;
  amount?: number | 'some' | 'all';
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  const containerVariants: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: stagger,
        delayChildren,
      },
    },
  };

  return (
    <motion.div
      className={className}
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once, amount }}
    >
      {children}
    </motion.div>
  );
}

export function RevealItem({
  children,
  direction = 'up',
  distance = 18,
  duration = 0.48,
  className,
}: {
  children: ReactNode;
  direction?: Direction;
  distance?: number;
  duration?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  const offset = {
    up: { x: 0, y: distance },
    down: { x: 0, y: -distance },
    left: { x: distance, y: 0 },
    right: { x: -distance, y: 0 },
    none: { x: 0, y: 0 },
  }[direction];

  const itemVariants: Variants = {
    hidden: { opacity: 0, x: offset.x, y: offset.y },
    visible: {
      opacity: 1,
      x: 0,
      y: 0,
      transition: { duration, ease: [0.22, 1, 0.36, 1] },
    },
  };

  return (
    <motion.div className={className} variants={itemVariants}>
      {children}
    </motion.div>
  );
}