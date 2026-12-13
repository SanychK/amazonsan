import {configured, supabase} from './supabase'

const CONSENT_KEY = 'amazonsan_analytics_consent'
const SESSION_KEY = 'amazonsan_analytics_session'
const makeId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
  })
}
const getSessionId = () => {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) { id = makeId(); sessionStorage.setItem(SESSION_KEY, id) }
    return id
  } catch { return makeId() }
}
const deviceType = () => {
  const width = window.innerWidth || 1024
  if (width < 640) return 'mobile'
  if (width < 1024) return 'tablet'
  return 'desktop'
}
const productIdFromPath = path => {
  const match = path.match(/^\/product\/([0-9a-f-]{36})\/?$/i)
  return match ? match[1] : null
}

export function startAnalytics() {
  if (!configured || !supabase || typeof window === 'undefined') return () => {}
  try { if (localStorage.getItem(CONSENT_KEY) !== 'granted') return () => {} } catch { return () => {} }

  const sessionId = getSessionId()
  let lastPath = ''
  let lastInteraction = 0
  let scrollMarks = new Set()
  let searchRecorded = false
  let disposed = false

  const send = (eventName, extra = {}) => {
    if (disposed || document.visibilityState === 'prerender') return
    const path = window.location.pathname.slice(0, 500) || '/'
    const referrerHost = document.referrer ? (() => {
      try { return new URL(document.referrer).hostname.slice(0, 120) } catch { return null }
    })() : null
    supabase.rpc('track_public_event', {
      p_event_id: makeId(),
      p_session_id: sessionId,
      p_event_name: eventName,
      p_page_path: path,
      p_referrer_host: referrerHost,
      p_product_id: productIdFromPath(path),
      p_category: null,
      p_campaign_id: null,
      p_placement_key: null,
      p_device_type: deviceType(),
      p_active_seconds: null,
      p_scroll_percent: null,
      ...extra
    }).then(({error}) => {
      if (error && import.meta.env.DEV) console.warn('AMAZONSAN analytics:', error.message)
    }).catch(() => {})
  }

  const recordPage = () => {
    const path = window.location.pathname
    if (path === lastPath) return
    lastPath = path
    scrollMarks = new Set()
    send('page_view')
    if (productIdFromPath(path)) send('product_view')
  }
  const onNavigate = () => window.setTimeout(recordPage, 0)
  const originalPushState = history.pushState
  const originalReplaceState = history.replaceState
  history.pushState = function (...args) {
    const result = originalPushState.apply(this, args)
    onNavigate()
    return result
  }
  history.replaceState = function (...args) {
    const result = originalReplaceState.apply(this, args)
    onNavigate()
    return result
  }
  const markInteraction = () => { lastInteraction = Date.now() }
  const onScroll = () => {
    markInteraction()
    const root = document.documentElement
    const maxScroll = Math.max(1, root.scrollHeight - window.innerHeight)
    const percent = Math.min(100, Math.round((window.scrollY / maxScroll) * 100))
    for (const mark of [25, 50, 75, 100]) {
      if (percent >= mark && !scrollMarks.has(mark)) {
        scrollMarks.add(mark)
        send('scroll_depth', {p_scroll_percent: mark})
      }
    }
  }
  const onClick = event => {
    markInteraction()
    const link = event.target?.closest?.('a[href]')
    if (link) {
      const campaignId = link.getAttribute('data-campaign-id')
      const campaignExtra = campaignId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(campaignId)
        ? {p_campaign_id: campaignId}
        : {}
      try {
        const url = new URL(link.href, window.location.href)
        if (url.origin !== window.location.origin) {
          send(/(^|\\.)amazon\\./i.test(url.hostname) || url.hostname === 'amzn.to' ? 'affiliate_click' : 'outbound_click', campaignExtra)
        }
      } catch {}
    }
    const category = event.target?.closest?.('.category-menu-item, .category-chip, .category-tile, .cat-link, [data-category]')
    if (category) {
      const value = (category.getAttribute('data-category') || category.querySelector('b')?.textContent || '').trim().slice(0, 80)
      send('category_open', value ? {p_category: value} : {})
    }
    const button = event.target?.closest?.('button')
    const action = button?.textContent?.replace(/\s+/g, ' ').trim().toLocaleLowerCase('uk-UA') || ''
    if (action === 'зберегти') send('favorite_add')
    if (action === 'порівняти') send('compare_add')
    if (action.includes('надіслати звернення')) send('lead_submit')
  }
  const isSearchInput = target => target?.matches?.('input[type="search"], input[placeholder*="Пошук"], input[placeholder*="пошук"]')
  const onSearchFocus = event => { if (isSearchInput(event.target)) searchRecorded = false }
  const onSearchInput = event => {
    if (isSearchInput(event.target) && !searchRecorded && String(event.target.value || '').trim()) {
      searchRecorded = true
      send('search_used')
    }
  }
  const onVisibility = () => { if (document.visibilityState === 'visible') markInteraction() }

  recordPage()
  window.addEventListener('popstate', onNavigate)
  window.addEventListener('scroll', onScroll, {passive:true})
  window.addEventListener('pointerdown', markInteraction, {passive:true})
  window.addEventListener('keydown', markInteraction)
  window.addEventListener('touchstart', markInteraction, {passive:true})
  window.addEventListener('click', onClick, true)
  window.addEventListener('focusin', onSearchFocus)
  window.addEventListener('input', onSearchInput)
  document.addEventListener('visibilitychange', onVisibility)
  const heartbeat = window.setInterval(() => {
    if (document.visibilityState === 'visible' && Date.now() - lastInteraction < 60000) send('engagement', {p_active_seconds:15})
  }, 15000)

  return () => {
    disposed = true
    window.clearInterval(heartbeat)
    window.removeEventListener('popstate', onNavigate)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pointerdown', markInteraction)
    window.removeEventListener('keydown', markInteraction)
    window.removeEventListener('touchstart', markInteraction)
    window.removeEventListener('click', onClick, true)
    window.removeEventListener('focusin', onSearchFocus)
    window.removeEventListener('input', onSearchInput)
    document.removeEventListener('visibilitychange', onVisibility)
    if (history.pushState !== originalPushState) history.pushState = originalPushState
    if (history.replaceState !== originalReplaceState) history.replaceState = originalReplaceState
  }
}
