import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../functions/api/ai-studio.js", import.meta.url),
  "utf8"
);

test("AI Studio image proxy accepts only files with recognized image signatures", () => {
  assert.match(source, /is\(0xFF,0xD8,0xFF\)\)mime='image\/jpeg'/);
  assert.match(source, /is\(0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A\)\)mime='image\/png'/);
  assert.match(source, /==='RIFF'[\s\S]*?==='WEBP'[\s\S]*?mime='image\/webp'/);
  assert.match(source, /\/avif\|avis\/[\s\S]*?mime='image\/avif'/);
  assert.doesNotMatch(source, /includes\(header\)\)mime=header/);
});

test("AI Studio image proxy rejects a declared MIME type that conflicts with file bytes", () => {
  assert.match(source, /header!==mime\)return json\(\{error:'Формат зображення не відповідає типу файлу/);
});
