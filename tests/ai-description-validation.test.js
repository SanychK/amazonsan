import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/ai-description.js";

const env = {
  AI: {},
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key"
};

async function runWithBody(body) {
  const originalFetch = globalThis.fetch;
  let externalCalls = 0;
  globalThis.fetch = async url => {
    externalCalls += 1;
    if (String(url).includes("/auth/v1/user")) {
      return new Response(JSON.stringify({ id: "admin-user" }), { status: 200 });
    }
    if (String(url).includes("/rest/v1/profiles")) {
      return new Response(JSON.stringify([{ is_admin: true }]), { status: 200 });
    }
    throw new Error("Unexpected external request");
  };
  try {
    const request = new Request("https://amazonsan.pages.dev/api/ai-description", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-admin-token",
        "Content-Type": "application/json"
      },
      body
    });
    const response = await onRequestPost({ request, env });
    return { response, externalCalls };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("AI description rejects malformed JSON with 400", async () => {
  const { response, externalCalls } = await runWithBody("{invalid json");
  const result = await response.json();
  assert.equal(response.status, 400);
  assert.match(result.error, /формат/i);
  assert.equal(externalCalls, 2);
});

test("AI description rejects non-object JSON with 400", async () => {
  for (const body of ["null", "[]", '"text"']) {
    const { response, externalCalls } = await runWithBody(body);
    const result = await response.json();
    assert.equal(response.status, 400);
    assert.match(result.error, /формат/i);
    assert.equal(externalCalls, 2);
  }
});
