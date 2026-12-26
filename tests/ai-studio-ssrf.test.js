import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/ai-studio.js";

const env = {
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key"
};

test("AI Studio image proxy blocks a redirect to a private IP before fetching it", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    calls.push({ target, options });

    if (target === "https://project.supabase.co/auth/v1/user") {
      return new Response(JSON.stringify({ id: "admin-user" }), { status: 200 });
    }
    if (target.startsWith("https://project.supabase.co/rest/v1/profiles")) {
      return new Response(JSON.stringify([{ is_admin: true }]), { status: 200 });
    }
    if (target === "https://images.unsplash.com/photo.jpg") {
      assert.equal(options.redirect, "manual");
      return new Response(null, {
        status: 302,
        headers: { location: "https://169.254.169.254/latest/meta-data/" }
      });
    }
    throw new Error("Unexpected fetch target: " + target);
  };

  try {
    const request = new Request("https://amazonsan.pages.dev/api/ai-studio", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-admin-token",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        mode: "background-image-proxy",
        url: "https://images.unsplash.com/photo.jpg"
      })
    });

    const response = await onRequestPost({ request, env });
    const result = await response.json();

    assert.equal(response.status, 400);
    assert.match(result.error, /заборонену адресу/i);
    assert.equal(calls.length, 3);
    assert.equal(calls.some(call => call.target.includes("169.254.169.254")), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
