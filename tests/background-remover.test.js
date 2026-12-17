import test from "node:test";
import assert from "node:assert/strict";
import worker from "../workers/background-remover.js";

const secret = "test-secret";

function request(bytes, mime) {
  return new Request("https://background-remover.internal/remove", {
    method: "POST",
    headers: {
      "X-AMAZONSAN-SECRET": secret,
      "X-IMAGE-CONTENT-TYPE": mime
    },
    body: bytes
  });
}

test("background remover rejects bytes that do not match the declared image MIME", async () => {
  let called = false;
  const response = await worker.fetch(
    request(new Uint8Array([0x89, 0x50, 0x4E, 0x47]), "image/jpeg"),
    {
      BACKGROUND_REMOVER_SECRET: secret,
      IMAGES: { input() { called = true; throw new Error("must not run"); } }
    }
  );
  assert.equal(response.status, 415);
  assert.equal(called, false);
});

test("background remover accepts matching PNG, JPEG, and WebP signatures", async () => {
  const cases = [
    ["image/png", [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]],
    ["image/jpeg", [0xFF, 0xD8, 0xFF]],
    ["image/webp", [0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]]
  ];
  for (const [mime, signature] of cases) {
    let called = false;
    const response = await worker.fetch(request(new Uint8Array(signature), mime), {
      BACKGROUND_REMOVER_SECRET: secret,
      IMAGES: {
        input(bytes) {
          called = true;
          assert.deepEqual(Array.from(bytes), signature);
          return { transform() { return { output() { return { response() {
            return new Response("ok", { headers: { "Content-Type": "image/png" } });
          } }; } }; } };
        }
      }
    });
    assert.equal(response.status, 200, mime);
    assert.equal(called, true, mime);
  }
});
