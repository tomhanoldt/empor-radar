// Decodes fussball.de's font-obfuscated digits.
// fussball.de serves scores as HTML entities (&#xE6xx;) that map to real digits via a
// response-specific WOFF. The digit glyphs are named ("zero".."nine") - we read them from the
// font cmap with fontkit. (No browser/Playwright, no Python needed.)

import { create } from "fontkit";
import { getBytes } from "./http.ts";

const DIGIT: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4",
  five: "5", six: "6", seven: "7", eight: "8", nine: "9",
};

/**
 * Resolves HTML entities (&#xNNNN; / &#DDDD;) and maps obfuscated digit code points via the font
 * cmap: known digits -> "0".."9", ordinary characters (":", space, ASCII) are kept, unknown PUA
 * characters (>= U+E000) are dropped. Pure - no network, testable.
 */
export function applyDigitMap(map: Map<number, string>, htmlFragment: string): string {
  const decoded = htmlFragment
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number.parseInt(d, 10)));
  let out = "";
  for (const ch of decoded) {
    const cp = ch.codePointAt(0)!;
    const digit = map.get(cp);
    if (digit !== undefined) out += digit;
    else if (cp < 0xe000) out += ch; // keep ":", space, ASCII
    // otherwise: unknown PUA character -> drop
  }
  return out;
}

export class FontDecoder {
  private cache = new Map<string, Promise<Map<number, string>>>();

  constructor(private readonly ua: string) {}

  private mapFor(fontName: string): Promise<Map<number, string>> {
    let p = this.cache.get(fontName);
    if (!p) {
      p = this.build(fontName);
      this.cache.set(fontName, p);
    }
    return p;
  }

  private async build(fontName: string): Promise<Map<number, string>> {
    const url = `https://www.fussball.de/export.fontface/-/format/woff/id/${fontName}/type/font`;
    const buf = await getBytes(url, this.ua);
    const font = create(Buffer.from(buf)) as {
      characterSet?: number[];
      glyphForCodePoint(cp: number): { name?: string } | undefined;
    };
    const m = new Map<number, string>();
    for (const cp of font.characterSet ?? []) {
      const name = font.glyphForCodePoint(cp)?.name;
      const digit = name ? DIGIT[name] : undefined;
      if (digit !== undefined) m.set(cp, digit);
    }
    return m;
  }

  /** Loads (cached) the cmap of the response-specific WOFF and decodes the HTML fragment. */
  async decode(fontName: string, htmlFragment: string): Promise<string> {
    return applyDigitMap(await this.mapFor(fontName), htmlFragment);
  }
}
