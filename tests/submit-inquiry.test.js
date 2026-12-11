import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/submit-inquiry.js";

const validBody = {
  productId: "529f561f-1558-484c-bff3-95ca665915d1",
  productTitle: "Навушники Sony",
  priceUah: 2499,
  customerName: "Олена",
  customerContact: "olena@example.com",
  message: "Хочу уточнити наявність."
};

const makeRequest = (body, options = {}) => new Request("https://amazonsan.pages.dev/api/submit-inquiry", {
  method: "POST",
  headers: {
    Origin: options.origin ?? "https://amazonsan.pages.dev",
    "Content-Type": "application/json",
    ...(options.headers || {})
  },
  body: JSON.stringify(body)
});

const env = {
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "server-only-test-key"
};

const jsonResponse = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json" }
});

test("rejects cross-origin and missing-origin requests before contacting providers", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("unexpected fetch"); };
  try {
    const crossOrigin = await onRequestPost({ request: makeRequest(validBody, {origin:"https://evil.example"}), env });
    const missingOrigin = await onRequestPost({ request: makeRequest(validBody, {origin:""}), env });
    assert.equal(crossOrigin.status, 403);
    assert.equal(missingOrigin.status, 403);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("honeypot submissions return a neutral success without writing data", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("unexpected fetch"); };
  try {
    const response = await onRequestPost({
      request: makeRequest({...validBody, company:"filled by bot"}),
      env
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {ok:true,emailSent:false});
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects invalid inquiry fields without contacting Supabase", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("unexpected fetch"); };
  try {
    const response = await onRequestPost({
      request: makeRequest({...validBody, productId:"not-a-uuid", customerContact:"x"}),
      env
    });
    assert.equal(response.status, 400);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("requires server-side Supabase credentials", async () => {
  const response = await onRequestPost({
    request: makeRequest(validBody),
    env: { SUPABASE_URL: env.SUPABASE_URL }
  });
  assert.equal(response.status, 503);
});

test("stores a valid inquiry even when optional email delivery is not configured", async () => {
  const originalFetch = globalThis.fetch;
  let inserted;
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), env.SUPABASE_URL + "/rest/v1/product_inquiries");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY);
    inserted = JSON.parse(options.body);
    return jsonResponse([{id:"inquiry-1",created_at:"2026-12-11T12:00:00.000Z"}], 201);
  };
  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {ok:true,emailSent:false});
    assert.equal(inserted.product_id, validBody.productId);
    assert.equal(inserted.product_title, validBody.productTitle);
    assert.equal(inserted.customer_contact, validBody.customerContact);
    assert.equal(inserted.status, "new");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("sends escaped owner email and records successful delivery", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({url:String(url),options});
    if (String(url).endsWith("/rest/v1/product_inquiries")) {
      return jsonResponse([{id:"inquiry-2",created_at:"2026-12-11T12:00:00.000Z"}], 201);
    }
    if (String(url) === "https://api.resend.com/emails") {
      const payload = JSON.parse(options.body);
      assert.equal(payload.to[0], "sanychs86@gmail.com");
      assert.match(payload.html, /&lt;img src=x onerror=alert\(1\)&gt;/);
      assert.doesNotMatch(payload.html, /<img src=x/);
      return jsonResponse({id:"email-1"}, 200);
    }
    if (String(url).includes("/rest/v1/product_inquiries?id=eq.inquiry-2")) {
      assert.equal(options.method, "PATCH");
      const update = JSON.parse(options.body);
      assert.ok(update.email_notification_sent_at);
      assert.equal(update.email_notification_error, null);
      return new Response(null, {status:204});
    }
    throw new Error("Unexpected URL: " + url);
  };
  try {
    const response = await onRequestPost({
      request: makeRequest({...validBody, productTitle:"<img src=x onerror=alert(1)>"}),
      env: {
        ...env,
        RESEND_API_KEY:"test-resend-key",
        RESEND_FROM_EMAIL:"AMAZONSAN <onboarding@resend.dev>",
        ADMIN_NOTIFICATION_EMAIL:"sanychs86@gmail.com"
      }
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {ok:true,emailSent:true});
    assert.equal(calls.length, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("stores inquiries with the existing public Supabase key without requiring service-role access", async () => {
  const originalFetch = globalThis.fetch;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), env.SUPABASE_URL + "/rest/v1/product_inquiries");
    requestOptions = options;
    return new Response(null, {status:201});
  };
  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        SUPABASE_URL: env.SUPABASE_URL,
        VITE_SUPABASE_ANON_KEY: "public-anon-test-key"
      }
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {ok:true,emailSent:false});
    assert.equal(requestOptions.headers.apikey, "public-anon-test-key");
    assert.equal(requestOptions.headers.Authorization, "Bearer public-anon-test-key");
    assert.equal(requestOptions.headers.Prefer, "return=minimal");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("can send the owner notification using the public database key without a service-role secret", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push(String(url));
    if (String(url).endsWith("/rest/v1/product_inquiries")) return new Response(null, {status:201});
    if (String(url) === "https://api.resend.com/emails") {
      const payload = JSON.parse(options.body);
      assert.equal(payload.to[0], "sanychs86@gmail.com");
      return jsonResponse({id:"email-public-key-1"});
    }
    throw new Error("Unexpected URL: " + url);
  };
  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        SUPABASE_URL: env.SUPABASE_URL,
        VITE_SUPABASE_ANON_KEY: "public-anon-test-key",
        RESEND_API_KEY: "test-resend-key",
        RESEND_FROM_EMAIL: "AMAZONSAN <onboarding@resend.dev>",
        ADMIN_NOTIFICATION_EMAIL: "sanychs86@gmail.com"
      }
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {ok:true,emailSent:true});
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("rejects malformed JSON and oversized request bodies", async () => {
  const malformed = await onRequestPost({
    request: new Request("https://amazonsan.pages.dev/api/submit-inquiry", {
      method:"POST",
      headers:{Origin:"https://amazonsan.pages.dev","Content-Type":"application/json"},
      body:"{invalid"
    }),
    env
  });
  assert.equal(malformed.status, 400);

  const oversized = await onRequestPost({
    request: new Request("https://amazonsan.pages.dev/api/submit-inquiry", {
      method:"POST",
      headers:{Origin:"https://amazonsan.pages.dev","Content-Type":"application/json"},
      body:JSON.stringify({...validBody,extra:"x".repeat(13000)})
    }),
    env
  });
  assert.equal(oversized.status, 413);
});
