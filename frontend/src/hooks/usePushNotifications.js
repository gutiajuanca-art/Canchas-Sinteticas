import { useState, useCallback } from 'react'
import { api } from '../lib/api'

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const arr = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i)
  return arr
}

export function usePushNotifications({ isAdmin = false } = {}) {
  const [status, setStatus] = useState('idle') // idle | requesting | granted | denied | unsupported

  const subscribe = useCallback(async () => {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setStatus('unsupported')
      return
    }
    if (Notification.permission === 'denied') { setStatus('denied'); return }
    if (Notification.permission === 'granted') {
      setStatus('granted')
    }

    setStatus('requesting')
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') { setStatus('denied'); return }

      const { data } = await api.get('/push/vapid-key')
      if (!data.publicKey) { setStatus('idle'); return }

      const reg = await navigator.serviceWorker.ready
      const existing = await reg.pushManager.getSubscription()
      const sub = existing || await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(data.publicKey),
      })

      const rawKey = sub.getKey('p256dh')
      const rawAuth = sub.getKey('auth')
      await api.post('/push/subscribe', {
        endpoint: sub.endpoint,
        keys: {
          p256dh: btoa(String.fromCharCode(...new Uint8Array(rawKey))),
          auth:   btoa(String.fromCharCode(...new Uint8Array(rawAuth))),
        },
        isAdmin,
      })
      setStatus('granted')
    } catch {
      setStatus('idle')
    }
  }, [isAdmin])

  return { status, subscribe }
}
