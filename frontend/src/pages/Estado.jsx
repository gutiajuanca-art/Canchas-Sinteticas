import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getReserva } from '../lib/api'
import { useReservaStatus } from '../hooks/useSocket'

const NOTAS_EFECTIVO = 'Pago en efectivo - pendiente confirmación presencial'

const ESTADOS = {
  pendiente_pago: {
    icon: '⏳',
    label: 'Pendiente de Pago',
    bg: 'bg-yellow-50 border-yellow-200',
    text: 'text-yellow-800',
  },
  validando: {
    icon: '🔍',
    label: 'Validando Pago',
    bg: 'bg-blue-50 border-blue-200',
    text: 'text-blue-800',
  },
  confirmada: {
    icon: '✅',
    label: '¡Reserva Confirmada!',
    bg: 'bg-green-50 border-green-200',
    text: 'text-green-800',
  },
  rechazada: {
    icon: '❌',
    label: 'Pago Rechazado',
    bg: 'bg-red-50 border-red-200',
    text: 'text-red-800',
  },
}

function formatHora(h) {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h12}:00 ${ampm}`
}

function minutosDesdeCreacion(createdAt) {
  if (!createdAt) return null
  const mins = Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000)
  if (mins < 1) return 'Justo ahora'
  if (mins === 1) return 'hace 1 minuto'
  if (mins < 60) return `hace ${mins} minutos`
  const hrs = Math.floor(mins / 60)
  return hrs === 1 ? 'hace 1 hora' : `hace ${hrs} horas`
}

// ─── Overlay de celebración ────────────────────────────────────────────────
function CelebrationOverlay({ onDismiss }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6"
      onClick={onDismiss}
    >
      <div
        className="bg-green-500 text-white rounded-3xl p-8 text-center shadow-2xl w-full max-w-sm"
        style={{ animation: 'bounceIn 0.5s ease-out' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="text-6xl mb-3" style={{ animation: 'spin 0.6s ease-out' }}>🎉</div>
        <h2 className="text-2xl font-bold mb-1">¡Reserva Confirmada!</h2>
        <p className="text-green-100 text-sm mb-5">La cancha te espera. ¡A jugar!</p>
        <button
          onClick={onDismiss}
          className="bg-white text-green-700 font-bold px-6 py-2.5 rounded-xl text-sm"
        >
          Ver detalles
        </button>
      </div>
    </div>
  )
}

export default function Estado() {
  const { reservaId } = useParams()
  const navigate = useNavigate()

  const [reserva, setReserva] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [justConfirmed, setJustConfirmed] = useState(false)
  const [now, setNow] = useState(Date.now())
  const prevEstadoRef = useRef(null)

  // Timer para "hace X minutos"
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  // Detectar transición → confirmada para celebración
  useEffect(() => {
    if (
      reserva &&
      ['pendiente_pago', 'validando'].includes(prevEstadoRef.current) &&
      reserva.estado === 'confirmada'
    ) {
      setJustConfirmed(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    prevEstadoRef.current = reserva?.estado
  }, [reserva?.estado]) // eslint-disable-line

  const cargar = useCallback(() => {
    getReserva(reservaId)
      .then(res => setReserva(res.data))
      .catch(() => setError('Reserva no encontrada'))
      .finally(() => setLoading(false))
  }, [reservaId])

  useEffect(() => { cargar() }, [cargar])

  useReservaStatus(reservaId, (data) => { setReserva(data) })

  if (loading) return (
    <Layout title="Estado de Reserva">
      <div className="text-center py-16">
        <div className="text-4xl animate-bounce mb-3">🔍</div>
        <p className="text-gray-500">Cargando...</p>
      </div>
    </Layout>
  )

  if (error || !reserva) return (
    <Layout title="Estado de Reserva">
      <div className="card text-center py-10">
        <p className="text-4xl mb-3">😕</p>
        <p className="text-red-500 mb-4">{error || 'No encontrada'}</p>
        <button onClick={() => navigate('/')} className="btn-primary">Ir al inicio</button>
      </div>
    </Layout>
  )

  const estado = ESTADOS[reserva.estado] || ESTADOS.pendiente_pago
  const isPending = ['pendiente_pago', 'validando'].includes(reserva.estado)
  const isConfirmada = reserva.estado === 'confirmada'
  const isRechazada = reserva.estado === 'rechazada'
  const esEfectivo = reserva.notas === NOTAS_EFECTIVO
  const tiempoDesde = minutosDesdeCreacion(reserva.created_at)

  // Mostrar notas solo si es rechazo con motivo real (no el texto de efectivo)
  const mostrarNotas = reserva.notas &&
    isRechazada &&
    !reserva.notas.includes('Pago en efectivo')

  const fechaLabel = reserva.fecha
    ? new Date(reserva.fecha.split('T')[0] + 'T12:00:00')
        .toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
    : ''

  return (
    <Layout title="Estado de Reserva">
      {/* Overlay celebración */}
      {justConfirmed && (
        <CelebrationOverlay onDismiss={() => setJustConfirmed(false)} />
      )}

      {/* ── Banner: esperar confirmación ── */}
      {isPending && (
        <div className="bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-2xl p-4 mb-4 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="text-2xl flex-shrink-0">👀</span>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm">Permanece en esta página</p>
              <p className="text-blue-100 text-xs mt-0.5 leading-relaxed">
                Te notificaremos aquí mismo cuando tu reserva sea confirmada
              </p>
            </div>
            <div className="flex-shrink-0 flex items-center gap-1.5 text-xs text-blue-200 mt-0.5">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse inline-block"></span>
              En vivo
            </div>
          </div>
          {tiempoDesde && (
            <p className="text-blue-200 text-xs mt-2.5 pl-9">
              Reserva creada {tiempoDesde}
            </p>
          )}
        </div>
      )}

      {/* ── Banner: confirmada ── */}
      {isConfirmada && (
        <div className="bg-gradient-to-r from-green-500 to-green-600 text-white rounded-2xl p-5 mb-4 shadow-sm text-center">
          <div className="text-4xl mb-2">🎉</div>
          <p className="font-bold text-lg">¡Tu reserva está confirmada!</p>
          <p className="text-green-100 text-sm mt-1">La cancha te espera. ¡Disfruta el partido!</p>
        </div>
      )}

      {/* ── Banner: rechazada ── */}
      {isRechazada && (
        <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-4 mb-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl">❌</span>
            <div>
              <p className="font-bold text-red-800">Pago no validado</p>
              <p className="text-sm text-red-600 mt-1">
                El comprobante no pudo ser verificado. Contacta al encargado del local o realiza una nueva reserva.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Estado card ── */}
      <div className={`card mb-4 border-2 ${estado.bg}`}>
        <div className="flex items-center gap-3">
          <span className="text-3xl">{estado.icon}</span>
          <div>
            <p className={`font-bold text-base ${estado.text}`}>{estado.label}</p>
            {esEfectivo && (
              <p className="text-xs text-gray-500 mt-0.5">💵 Pago en efectivo presencial</p>
            )}
          </div>
        </div>
      </div>

      {/* ── Detalles ── */}
      <div className="card mb-4">
        <h3 className="font-bold text-gray-900 mb-3">Detalle de tu Reserva</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">ID</span>
            <span className="font-mono font-bold">#{reserva.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Cancha</span>
            <span className="font-medium">{reserva.cancha?.nombre}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Fecha</span>
            <span className="font-medium capitalize">{fechaLabel}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Horario</span>
            <span className="font-medium">
              {formatHora(reserva.hora_inicio)} – {formatHora(reserva.hora_fin)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Cliente</span>
            <span className="font-medium">{reserva.cliente_nombre}</span>
          </div>
          <div className="flex justify-between border-t pt-2 mt-2">
            <span className="text-gray-500 font-medium">Monto</span>
            <span className="font-bold text-green-700 text-base">
              S/ {Number(reserva.monto).toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* ── Comprobante ── */}
      {reserva.comprobante_url && (
        <div className="card mb-4">
          <p className="font-medium text-gray-700 mb-2">Comprobante enviado</p>
          <img
            src={reserva.comprobante_url}
            alt="Comprobante"
            className="w-full rounded-lg border"
          />
        </div>
      )}

      {/* ── Nota real del admin (solo rechazo con motivo) ── */}
      {mostrarNotas && (
        <div className="card mb-4 bg-red-50 border border-red-100">
          <p className="text-sm font-medium text-red-700 mb-1">Motivo del rechazo:</p>
          <p className="text-sm text-red-600">{reserva.notas}</p>
        </div>
      )}

      {/* ── Acciones ── */}
      <div className="space-y-3">
        {reserva.estado === 'pendiente_pago' && !esEfectivo && (
          <button
            onClick={() => navigate(`/comprobante/${reserva.id}`)}
            className="btn-primary"
          >
            📤 Subir Comprobante de Pago
          </button>
        )}
        <button onClick={() => navigate('/')} className="btn-secondary">
          Hacer otra reserva
        </button>
      </div>

      {/* Animaciones CSS */}
      <style>{`
        @keyframes bounceIn {
          0%   { transform: scale(0.7); opacity: 0; }
          60%  { transform: scale(1.05); opacity: 1; }
          100% { transform: scale(1); }
        }
      `}</style>
    </Layout>
  )
}
