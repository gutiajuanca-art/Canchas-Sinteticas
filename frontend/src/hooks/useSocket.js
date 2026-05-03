import { useEffect, useRef, useCallback } from 'react'
import { io } from 'socket.io-client'

const WS_URL = import.meta.env.VITE_WS_URL || '/'

let socketInstance = null

function getSocket() {
  if (!socketInstance) {
    socketInstance = io(WS_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    })
  }
  return socketInstance
}

export function useSocket(events = {}) {
  const socketRef = useRef(null)

  useEffect(() => {
    const socket = getSocket()
    socketRef.current = socket

    Object.entries(events).forEach(([event, handler]) => {
      socket.on(event, handler)
    })

    return () => {
      Object.keys(events).forEach((event) => {
        socket.off(event)
      })
    }
  }, [])

  const joinCancha = useCallback((canchaId, fecha) => {
    socketRef.current?.emit('join_cancha', { cancha_id: canchaId, fecha })
  }, [])

  return { socket: socketRef, joinCancha }
}

export function useReservaStatus(reservaId, onUpdate) {
  useEffect(() => {
    if (!reservaId) return
    const socket = getSocket()
    const event = `reserva_${reservaId}_actualizada`
    socket.on(event, onUpdate)
    return () => socket.off(event, onUpdate)
  }, [reservaId, onUpdate])
}

// Une al cliente a la sala admin y se mantiene unido tras reconexiones
export function useAdminRoom() {
  useEffect(() => {
    const socket = getSocket()
    const join = () => socket.emit('join_admin')
    socket.on('connect', join)
    if (socket.connected) join()
    return () => socket.off('connect', join)
  }, [])
}
