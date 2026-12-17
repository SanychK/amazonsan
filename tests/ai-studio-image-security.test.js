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

test("AI Studio photo background validates decoded PNG, JPEG, and WebP signatures", () => {
  assert.match(source, /const declaredMime=match\[1\]==='jpeg'\?'image\/jpeg':'image\/'\+match\[1\]/);
  assert.match(source, /declaredMime==='image\/png'[\s\S]*?bytes\[0\]===0x89[\s\S]*?bytes\[7\]===0x0A/);
  assert.match(source, /declaredMime==='image\/jpeg'[\s\S]*?bytes\[0\]===0xFF[\s\S]*?bytes\[2\]===0xFF/);
  assert.match(source, /String\.fromCharCode\(\.\.\.bytes\.subarray\(0,4\)\)==='RIFF'[\s\S]*?String\.fromCharCode\(\.\.\.bytes\.subarray\(8,12\)\)==='WEBP'/);
  assert.match(source, /if\(!signatureMatches\)return json\(\{error:'Вміст фото не відповідає заявленому формату\./);
});

test("AI Studio generated backgrounds validate Base64, size, and actual image signatures", () => {
  assert.match(source, /imageResult\.length>12\*1024\*1024/);
  assert.ok(source.includes("!/^[A-Za-z0-9+/]+={0,2}$/.test(imageResult)"));
  assert.match(source, /outputBinary\.length>9\*1024\*1024/);
  assert.match(source, /outputIs\(0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A\)\?'image\/png'/);
  assert.match(source, /outputIs\(0xFF,0xD8,0xFF\)\?'image\/jpeg'/);
  assert.match(source, /==='RIFF'[\s\S]*?==='WEBP'\?'image\/webp'/);
  assert.match(source, /if\(!mimeType\)throw Error\('Модель повернула файл у непідтримуваному форматі/);
});

test("AI Studio background search safely skips malformed image results", () => {
  assert.match(source, /x&&typeof x\.url==='string'\?x\.url:''/);
  assert.match(source, /try\{const parsedUrl=new URL\(imageUrl\);if\(parsedUrl\.protocol!=='https:'\)continue;hostname=parsedUrl\.hostname\}catch\{continue\}/);
  assert.match(source, /x&&x\.source\|\|hostname/);
});
