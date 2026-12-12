import test from "node:test"
import assert from "node:assert/strict"
import worker from "../worker/index.js"

test("Worker routes the inquiry endpoint to the Pages-compatible handler", async () => {
  const originalFetch = globalThis.fetch
  let saved = false
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), "https://project.supabase.co/rest/v1/product_inquiries")
    assert.equal(options.method, "POST")
    saved = true
    return new Response(null, { status: 201 })
  }

  try {
    const request = new Request("https://amazonsan.pages.dev/api/submit-inquiry", {
      method: "POST",
      headers: {
        Origin: "https://amazonsan.pages.dev",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        productId: "529f561f-1558-484c-bff3-95ca665915d1",
        productTitle: "Тестовий товар",
        priceUah: 100,
        customerName: "Тест",
        customerContact: "test@example.com",
        message: ""
      })
    })
    const response = await worker.fetch(request, {
      SUPABASE_URL: "https://project.supabase.co",
      VITE_SUPABASE_ANON_KEY: "test-public-key",
      ASSETS: { fetch: async () => new Response("asset fallback") }
    })

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { ok: true, emailSent: false })
    assert.equal(saved, true)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("Worker rejects unsupported methods on the inquiry endpoint", async () => {
  const response = await worker.fetch(
    new Request("https://amazonsan.pages.dev/api/submit-inquiry", { method: "GET" }),
    { ASSETS: { fetch: async () => new Response("asset fallback") } }
  )

  assert.equal(response.status, 405)
  assert.match((await response.json()).error, /Метод запиту/)
})

test("Worker forwards non-API requests to static assets", async () => {
  let forwarded = false
  const response = await worker.fetch(
    new Request("https://amazonsan.pages.dev/catalog"),
    {
      ASSETS: {
        fetch: async request => {
          forwarded = true
          assert.equal(new URL(request.url).pathname, "/catalog")
          return new Response("static app")
        }
      }
    }
  )

  assert.equal(forwarded, true)
  assert.equal(await response.text(), "static app")
})
