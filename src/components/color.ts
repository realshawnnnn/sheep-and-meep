export type Hsl = { h: number; s: number; l: number };

export function validHexColor(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

export function hexToHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const chroma = high - low;
  const lightness = (high + low) / 2;
  if (!chroma) return { h: 0, s: 0, l: lightness * 100 };
  const sector = high === r ? (g - b) / chroma : high === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma;
  return {
    h: (sector * 60 + 360) % 360,
    s: 100 * chroma / (1 - Math.abs(2 * lightness - 1)),
    l: lightness * 100,
  };
}

export function hslToHex({ h, s, l }: Hsl) {
  const hue = ((h % 360) + 360) % 360;
  const lightness = l / 100;
  const amplitude = s / 100 * Math.min(lightness, 1 - lightness);
  const channels = [0, 8, 4].map(offset => {
    const k = (offset + hue / 30) % 12;
    const channel = lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(channel * 255).toString(16).padStart(2, '0');
  });
  return '#' + channels.join('');
}
