import { onRequestPost } from '../functions/api/submit-inquiry.js'

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  }
})

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname === '/api/submit-inquiry') {
      if (request.method !== 'POST') {
        return json({ error: 'Метод запиту не підтримується.' }, 405)
      }

      return onRequestPost({ request, env })
    }

    return env.ASSETS.fetch(request)
  }
}
