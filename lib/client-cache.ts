'use client'

const DYNAMIC_CACHE_NAMES = [
  'feed-cache',
  'apis',
  'pages',
  'pages-rsc',
  'pages-rsc-prefetch',
  'start-url',
  'next-data',
]

async function clearBrowserCaches() {
  if (typeof window === 'undefined' || !('caches' in window)) return

  try {
    const cacheKeys = await caches.keys()
    await Promise.all(
      cacheKeys
        .filter((key) => DYNAMIC_CACHE_NAMES.some((name) => key.includes(name)))
        .map((key) => caches.delete(key))
    )
  } catch {
    // Best effort only.
  }
}

function notifyServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  try {
    navigator.serviceWorker.controller?.postMessage({ type: 'purge-dynamic-caches' })
  } catch {
    // Best effort only.
  }
}

export async function purgeDynamicCaches() {
  await clearBrowserCaches()
  notifyServiceWorker()
}
