import { afterEach, describe, expect, it, vi } from 'vitest'
import workerSource from '../../public/sw.js?raw'
import { registerServiceWorker } from './pwa'

type Handler = (event: Record<string, unknown>) => void

// Runs public/sw.js with fake service worker globals and returns its event handlers.
function loadWorker(network: (url: string) => Response) {
  const handlers: Record<string, Handler> = {}
  const stored = new Map<string, Response>()
  const cache = {
    addAll: vi.fn<(urls: string[]) => Promise<void>>(async () => {}),
    put: vi.fn<(key: unknown, response: Response) => Promise<void>>(async (key, response) => {
      stored.set(typeof key === 'string' ? key : (key as Request).url, response)
    }),
  }
  const context = {
    self: {
      location: { origin: 'https://app.test' },
      addEventListener: (type: string, handler: Handler) => (handlers[type] = handler),
      skipWaiting: () => {},
      clients: { claim: async () => {} },
    },
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => true,
      match: async (key: unknown) =>
        stored.get(typeof key === 'string' ? key : (key as Request).url),
    },
    fetch: vi.fn<(request: Request) => Promise<Response>>(async (request) => network(request.url)),
  }
  // The worker only touches these globals; each one is passed in as a parameter.
  new Function('self', 'caches', 'fetch', workerSource)(context.self, context.caches, context.fetch)
  async function request(url: string, init: { method?: string; mode?: string } = {}) {
    let responded: Promise<Response> | undefined
    handlers.fetch!({
      request: { url, method: init.method || 'GET', mode: init.mode || 'cors' },
      respondWith: (value: Promise<Response>) => (responded = value),
    })
    const response = responded ? await responded : undefined
    await new Promise((resolve) => setTimeout(resolve, 0))
    return response
  }
  return { request, stored, fetch: context.fetch }
}

describe('service worker', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('leaves Supabase and writes to the network, never to the cache', async () => {
    const worker = loadWorker(() => new Response('{}'))
    expect(await worker.request('https://x.supabase.co/rest/v1/goal_templates')).toBeUndefined()
    expect(await worker.request('https://app.test/assets/a.js', { method: 'POST' })).toBeUndefined()
    expect(worker.stored.size).toBe(0)
  })

  it('serves the page from the network and falls back to the cached page offline', async () => {
    let online = true
    const worker = loadWorker(() => {
      if (!online) throw new TypeError('offline')
      return new Response('<html>novo</html>', { headers: { 'content-type': 'text/html' } })
    })
    expect(await (await worker.request('https://app.test/', { mode: 'navigate' }))!.text()).toBe(
      '<html>novo</html>',
    )
    online = false
    const offline = await worker.request('https://app.test/?invite=abc', { mode: 'navigate' })
    expect(offline!.status).toBe(200)
  })

  it('caches build files but not the HTML fallback of a missing old file', async () => {
    const worker = loadWorker((url) =>
      url.endsWith('old.js')
        ? new Response('<html></html>', { headers: { 'content-type': 'text/html' } })
        : new Response('code', { headers: { 'content-type': 'text/javascript' } }),
    )
    await worker.request('https://app.test/assets/new.js')
    await worker.request('https://app.test/assets/old.js')
    expect([...worker.stored.keys()]).toEqual(['https://app.test/assets/new.js'])
    await worker.request('https://app.test/assets/new.js')
    expect(worker.fetch).toHaveBeenCalledTimes(2)
  })

  it('is registered only in the published build', () => {
    const register = vi.fn<(url: string) => Promise<void>>(async () => {})
    vi.stubGlobal('navigator', { serviceWorker: { register } })
    const listen = vi.spyOn(window, 'addEventListener')
    registerServiceWorker(false)
    expect(listen).not.toHaveBeenCalledWith('load', expect.anything())
    registerServiceWorker(true)
    window.dispatchEvent(new Event('load'))
    expect(register).toHaveBeenCalledWith('/sw.js')
  })
})
