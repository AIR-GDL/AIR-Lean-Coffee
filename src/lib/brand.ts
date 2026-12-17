// Brand color shared by the app (global settings) and server-rendered emails.
// Coffee brown is the default; admins can change it in Settings > Appearance.
export const DEFAULT_BRAND_COLOR = '#6f4e37';

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string): boolean {
  return HEX_COLOR_PATTERN.test(value);
}

function toRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

/** Mixes `color` with `other`; `weight` is the share of `color` (0 to 1). Mirrors CSS color-mix for emails. */
export function mixHex(color: string, other: string, weight: number): string {
  const a = toRgb(color);
  const b = toRgb(other);
  return toHex([0, 1, 2].map((i) => a[i] * weight + b[i] * (1 - weight)) as [number, number, number]);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
