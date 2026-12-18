import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/submit-inquiry.js";

const validBody = {
  productId: "529f561f-1558-484c-bff3-95ca665915d1",
  productTitle: "Тестовий товар",
  customerName: "Тест",
  customerContact: "+380 67 123 45 67",
  message: "Перевірка",
  priceUah: 500
};

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key",
  RESEND_API_KEY: "test-resend-key",
  RESEND_FROM_EMAIL: "AMAZONSAN <test@example.com>",
  ADMIN_NOTIFICATION_EMAIL: "admin@example.com"
};

const makeRequest = (body = validBody) => new Request("https://amazonsan.pages.dev/api/submit-inquiry", {
  method: "POST",
  headers: {
    Origin: "https://amazonsan.pages.dev",
    "Content-Type": "application/json"
  },
  body: JSON.stringify(body)
});

test("inquiry remains successfully saved when Resend has a network failure", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes("/rest/v1/products")) {
      return new Response(JSON.stringify([{ id: validBody.productId, title: "Тестовий товар", price_uah: 500 }]), { status: 200 });
    }
    if (String(url).includes("/rest/v1/product_inquiries")) {
      return new Response(null, { status: 201 });
    }
    throw new Error("simulated Resend network failure");
  };

  try {
    const response = await onRequestPost({ request: makeRequest(), env });
    const result = await response.json();
    assert.equal(response.status, 200);
    assert.equal(result.ok, true);
    assert.equal(result.emailSent, false);
    assert.equal(result.emailStatus, "failed");
    assert.equal(calls.length, 3);
    assert.match(calls[0].url, /\/rest\/v1\/products\?/);
    assert.match(calls[1].url, /\/rest\/v1\/product_inquiries$/);
    assert.equal(calls[2].url, "https://api.resend.com/emails");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("invalid phone is rejected before saving or sending", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error("fetch should not be called");
  };

  try {
    const response = await onRequestPost({
      request: makeRequest({ ...validBody, customerContact: "123" }),
      env
    });
    const result = await response.json();
    assert.equal(response.status, 400);
    assert.equal(result.error.includes("телефону"), true);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("database save failure prevents email sending", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async url => {
    calls += 1;
    if (String(url).includes("/rest/v1/products")) {
      return new Response(JSON.stringify([{ id: validBody.productId, title: "Тестовий товар", price_uah: 500 }]), { status: 200 });
    }
    return new Response("database unavailable", { status: 503 });
  };

  try {
    const response = await onRequestPost({ request: makeRequest(), env });
    const result = await response.json();
    assert.equal(response.status, 502);
    assert.equal(result.ok, undefined);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("oversized inquiry body is rejected before any external request", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error("fetch should not be called");
  };

  try {
    const response = await onRequestPost({
      request: makeRequest({ ...validBody, message: "x".repeat(13 * 1024) }),
      env
    });
    const result = await response.json();
    assert.equal(response.status, 413);
    assert.match(result.error, /завелике/i);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("streaming inquiry body limit works without Content-Length", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error("fetch should not be called");
  };

  const oversized = JSON.stringify({
    ...validBody,
    message: "x".repeat(13 * 1024)
  });
  const request = new Request("https://amazonsan.pages.dev/api/submit-inquiry", {
    method: "POST",
    headers: {
      Origin: "https://amazonsan.pages.dev",
      "Content-Type": "application/json"
    },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(oversized));
        controller.close();
      }
    }),
    duplex: "half"
  });

  try {
    const response = await onRequestPost({ request, env });
    const result = await response.json();
    assert.equal(response.status, 413);
    assert.match(result.error, /завелике/i);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("malformed JSON is rejected with 400 before external requests", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("fetch should not be called"); };
  try {
    const request = new Request("https://amazonsan.pages.dev/api/submit-inquiry", {
      method: "POST",
      headers: { Origin: "https://amazonsan.pages.dev", "Content-Type": "application/json" },
      body: "{invalid json"
    });
    const response = await onRequestPost({ request, env });
    const result = await response.json();
    assert.equal(response.status, 400);
    assert.match(result.error, /формат/i);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("non-object JSON bodies are rejected with 400 before external requests", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("fetch should not be called"); };
  try {
    for (const body of ["null", "[]", '"text"']) {
      const request = new Request("https://amazonsan.pages.dev/api/submit-inquiry", {
        method: "POST",
        headers: { Origin: "https://amazonsan.pages.dev", "Content-Type": "application/json" },
        body
      });
      const response = await onRequestPost({ request, env });
      assert.equal(response.status, 400);
    }
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
