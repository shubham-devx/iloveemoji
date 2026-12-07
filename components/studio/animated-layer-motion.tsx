"use client";

import type { CSSProperties, ReactNode } from "react";
import { motion, useTransform, type MotionValue } from "motion/react";
import { sampleAnimationTracks, type AnimationFrame } from "@/lib/animation-engine";
import type { AnimationMode, AnimationTrack } from "@/types/editor";

export function AnimatedLayerMotion({
  tracks,
  mode,
  speed,
  playhead,
  className,
  style,
  children,
}: {
  tracks: AnimationTrack[];
  mode: AnimationMode;
  speed: number;
  playhead: MotionValue<number>;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const frame = useTransform(playhead, (time) => sampleAnimationTracks(tracks, mode, time / 1000, speed));
  const x = useTransform(frame, (value: AnimationFrame) => value.x);
  const y = useTransform(frame, (value: AnimationFrame) => value.y);
  const rotate = useTransform(frame, (value: AnimationFrame) => value.rotate);
  const scale = useTransform(frame, (value: AnimationFrame) => value.scale);
  const opacity = useTransform(frame, (value: AnimationFrame) => value.opacity);

  return (
    <motion.div className={className} style={{ x, y, rotate, scale, opacity, ...style }}>
      {children}
    </motion.div>
  );
}
