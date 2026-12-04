// News-image entry for make.fun bounty news-image-20261204 (Node 22, stdlib only).
//
// The entry is one picture for Friday 4 December 2026: a broadsheet front page
// with 30 dated stories — Kyiv holds a Day of Mourning, Tehran claims more
// tankers hit sea mines in Hormuz, Kim Jong Un returns home at dawn — plus a
// numbers strip, a map of the day, and a date check. The picture lives in this
// repo as entry.png. It is JPEG bytes: the rules let the file be a PNG or a
// JPEG, told apart by its first bytes, while the name stays entry.png. This
// program copies it, byte for byte, to the output directory the grader reads
// (/output/entry.png in the container, MAKEFUN_OUTPUT_DIR outside it). It takes
// no input, makes no network calls, and writes the same bytes on every run,
// so the two grading runs agree.
//
// Usage (local): mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, copyFileSync, fstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 1_048_576;
const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;

const picture = new URL('./entry.png', import.meta.url);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
copyFileSync(picture, join(outDir, 'entry.png'));

// The gate refuses a picture past its limits; this program copies it either
// way and names on stderr each limit the picture is past, so a local run
// shows it before submitting. Dimensions come from the PNG's IHDR chunk or
// the JPEG's first frame header.
for (const line of pictureProblems(picture)) console.error(line);

function pictureProblems(file: URL): string[] {
  const fd = openSync(file, 'r');
  let size: number;
  let head: Buffer;
  try {
    size = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(size, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const name = 'entry.png';
  const dims = pictureDimensions(head);
  const found: string[] = [];
  if (size > MAX_BYTES) {
    found.push(`picture cap: ${name} is ${size.toLocaleString('en-US')} bytes (max ${MAX_BYTES.toLocaleString('en-US')})`);
  }
  if (dims === null) {
    found.push(`picture: ${name} is neither a PNG nor a JPEG whose size can be read`);
  } else if (dims.width > MAX_WIDTH || dims.height > MAX_HEIGHT) {
    found.push(`picture cap: ${name} is ${dims.width}x${dims.height} pixels (max ${MAX_WIDTH}x${MAX_HEIGHT})`);
  }
  return found;
}

/** A PNG's or a JPEG's width and height in pixels from its first bytes, or null when it is neither. */
function pictureDimensions(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && pngMagic.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR') {
    return { width: u32(16), height: u32(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  // A JPEG: walk its segments to the first frame header (SOF0 to SOF15, skipping DHT, JPG and DAC).
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const m = b[at + 1]!;
    if (m === 0xff) at += 1;
    else if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) at += 2;
    else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { width: u16(at + 7), height: u16(at + 5) };
    else if (m === 0xd9 || m === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
