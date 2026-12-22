import type React from 'react';
import {Easing, interpolate, random} from 'remotion';
import type {CameraMotion, Transition} from './types';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** camera_motion → CSS transform, tính hoàn toàn từ số khung (skill 05, Bước 3) */
export function cameraTransform(m: CameraMotion, f: number, duration: number, seed: string): string {
  const p = interpolate(f, [0, Math.max(1, duration)], [0, 1], clamp);
  switch (m) {
    case 'static':
      return 'none';
    case 'slow_zoom_in':
      return `scale(${1 + 0.15 * p})`;
    case 'slow_zoom_out':
      return `scale(${1.15 - 0.15 * p})`;
    case 'punch_in':
      return `scale(${interpolate(f, [0, 6], [1, 1.18], {...clamp, easing: Easing.out(Easing.cubic)})})`;
    case 'pan_left':
      return `scale(1.12) translateX(${5 - 10 * p}%)`;
    case 'pan_right':
      return `scale(1.12) translateX(${-5 + 10 * p}%)`;
    case 'pan_up':
      return `scale(1.12) translateY(${5 - 10 * p}%)`;
    case 'pan_down':
      return `scale(1.12) translateY(${-5 + 10 * p}%)`;
    case 'ken_burns':
      return `scale(${1 + 0.18 * p}) translate(${-2.5 * p}%, ${-2 * p}%)`;
    case 'parallax':
      return `scale(${1.05 + 0.05 * p}) translateX(${2 - 4 * p}%)`;
    case 'shake_light': {
      if (f > 8) return 'scale(1.02)';
      const dx = (random(`${seed}-x-${f}`) - 0.5) * 8;
      const dy = (random(`${seed}-y-${f}`) - 0.5) * 8;
      return `translate(${dx}px, ${dy}px) scale(1.02)`;
    }
    default:
      return 'none';
  }
}

/** transition_in → style cho các khung đầu của cảnh (không dời timeline — skill 05, Bước 4) */
export function transitionStyle(t: Transition, f: number, frames: number): React.CSSProperties {
  const p = interpolate(f, [0, frames], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  switch (t) {
    case 'crossfade':
      return {opacity: p};
    case 'whip':
      return {transform: `translateX(${(1 - p) * 100}%)`, filter: p < 1 ? `blur(${(1 - p) * 18}px)` : undefined};
    case 'zoom_through':
      return {opacity: p, transform: `scale(${1.25 - 0.25 * p})`};
    case 'slide_left':
      return {transform: `translateX(${(1 - p) * 100}%)`};
    case 'slide_up':
      return {transform: `translateY(${(1 - p) * 100}%)`};
    case 'glitch': {
      const on = f < frames && Math.floor(f / 2) % 2 === 0;
      return on ? {transform: `translateX(${(1 - p) * 24}px)`, filter: 'hue-rotate(90deg) saturate(2)'} : {};
    }
    case 'fade_from_black':
      return {filter: `brightness(${interpolate(f, [0, 12], [0, 1], clamp)})`};
    default:
      return {};
  }
}

/** Hiệu ứng "nảy" vào cho chữ: 0 → 1 */
export const popIn = (f: number, fps: number, delay = 0) =>
  interpolate(f - delay, [0, Math.round(fps / 3)], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.6))});
