import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getReserva } from '../lib/api'
import { useReservaStatus } from '../hooks/useSocket'

const ESTADOS = {
  pendiente_pago: {
    icon: '⏳',
    label: 'Pendiente de Pago',
    color: 'yellow',
    desc: 'Realiza el pago por Yape y sube el comprobante.',
    bg: 'bg-yellow-50 border-yellow-200',
    text: 'text-yellow-800',
  },
  validando: {
    icon: '🔍',
    label: 'Validando Pago',
    color: 'blue',
    desc: 'El administrador está revisando tu comprobante. Te avisamos en breve.',
    bg: 'bg-blue-50 border-blue-200',
    text: 'text-blue-800',
  },
  confirmada: {
    icon: '✅',
    label: '¡Reserva Confirmada!',
    color: 'green',
    desc: 'Tu pago fue aprobado. La cancha está reservada para ti.',
    bg: 'bg-green-50 border-green-200',
    text: 'text-green-800',
  },
  rechazada: {
    icon: '❌',
    label: 'Pago Rechazado',
    color: 'red',
    desc: 'El comprobante no fue validado. Contacta al administrador.',
    bg: 'bg-red-50 border-red-200',
    text: 'text-red-800',
  },
}

function formatFecha(fechaStr) {
  if (!fechaStr) return ''
  return new Date(fechaStr).toLocaleDateString('es-PE', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
}

function formatHora(h) {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h12}:00 ${ampm}`
}

export default function Estado() {
  const { reservaId } = useParams()
  const navigate = useNavigate()

  const [reserva, setReserva] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(() => {
    getReserva(reservaId)
      .then(res => setReserva(res.data))
      .catch(() => setError('Reserva no encontrada'))
      .finally(() => setLoading(false))
  }, [reservaId])

  useEffect(() => { cargar() }, [cargar])

  // Actualizar en tiempo real cuando el admin apruebe/rechace
  useReservaStatus(reservaId, (data) => {
    setReserva(data)
  })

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

  return (
    <Layout title="Estado de Reserva">
      {/* Estado badge */}
      <div className={`card mb-4 border-2 ${estado.bg}`}>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-4xl">{estado.icon}</span>
          <div>
            <p className={`font-bold text-lg ${estado.text}`}>{estado.label}</p>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse inline-block"></span>
              Actualización en tiempo real
            </p>
          </div>
        </div>
        <p className="text-sm text-gray-600">{estado.desc}</p>
      </div>

      {/* Detalles */}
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
            <span className="font-medium capitalize">
              {new Date(reserva.fecha).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Horario</span>
            <span className="font-medium">{formatHora(reserva.hora_inicio)} – {formatHora(reserva.hora_fin)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Cliente</span>
            <span className="font-medium">{reserva.cliente_nombre}</span>
          </div>
          <div className="flex justify-between border-t pt-2 mt-2">
            <span className="text-gray-500 font-medium">Monto</span>
            <span className="font-bold text-green-700 text-base">S/ {Number(reserva.monto).toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Comprobante */}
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

      {/* Notas del admin */}
      {reserva.notas && (
        <div className="card mb-4 bg-gray-50">
          <p className="text-sm font-medium text-gray-700 mb-1">Nota del administrador:</p>
          <p className="text-sm text-gray-600">{reserva.notas}</p>
        </div>
      )}

      {/* Acciones */}
      <div className="space-y-3">
        {reserva.estado === 'pendiente_pago' && (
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
    </Layout>
  )
}
