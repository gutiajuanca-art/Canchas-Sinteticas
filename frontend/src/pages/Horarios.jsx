import { useState, useEffect, useCallback } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getDisponibilidad } from '../lib/api'
import { useSocket } from '../hooks/useSocket'

// ─── Modal info cancha ─────────────────────────────────────────────────────
function ModalInfoCancha({ cancha, onClose }) {
  if (!cancha) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-lg rounded-t-2xl p-6 pb-8 shadow-2xl max-h-[80vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">{cancha.nombre}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {cancha.foto_url && (
          <img
            src={cancha.foto_url}
            alt={cancha.nombre}
            className="w-full h-40 object-cover rounded-xl mb-4"
          />
        )}

        <div className="space-y-3">
          {cancha.descripcion && (
            <div>
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">Descripción</p>
              <p className="text-sm text-gray-700">{cancha.descripcion}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {cancha.capacidad && (
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400 mb-1">👥 Capacidad</p>
                <p className="text-sm font-medium text-gray-900">{cancha.capacidad}</p>
              </div>
            )}
            {cancha.dimensiones && (
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400 mb-1">📐 Dimensiones</p>
                <p className="text-sm font-medium text-gray-900">{cancha.dimensiones}</p>
              </div>
            )}
          </div>

          {cancha.deportes && (
            <div className="bg-green-50 rounded-xl p-3">
              <p className="text-xs text-green-600 font-medium mb-2">🏅 Deportes disponibles</p>
              <div className="flex flex-wrap gap-2">
                {cancha.deportes.split(',').map(d => (
                  <span
                    key={d.trim()}
                    className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full font-medium"
                  >
                    {d.trim()}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="bg-gray-50 rounded-xl p-3 flex items-center justify-between">
            <span className="text-sm text-gray-600">Precio por hora</span>
            <span className="text-lg font-bold text-green-700">
              S/ {Number(cancha.precio_por_hora).toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Slot card ─────────────────────────────────────────────────────────────
function SlotCard({ slot, onSelect }) {
  const hora = slot.hora_inicio
  const ampm = hora >= 12 ? 'PM' : 'AM'
  const hora12 = hora > 12 ? hora - 12 : hora === 0 ? 12 : hora

  if (!slot.disponible) {
    return (
      <div className="flex items-center justify-between p-4 rounded-xl bg-red-50 border-2 border-red-200 opacity-70">
        <div>
          <p className="font-bold text-red-700">{hora12}:00 {ampm}</p>
          <p className="text-xs text-red-500">Ocupado</p>
        </div>
        <span className="text-2xl">🔴</span>
      </div>
    )
  }

  return (
    <button
      onClick={() => onSelect(slot)}
      className="flex items-center justify-between p-4 rounded-xl bg-green-50 border-2 border-green-200 hover:border-green-500 hover:bg-green-100 transition-all active:scale-95 w-full text-left"
    >
      <div>
        <p className="font-bold text-green-800">{hora12}:00 {ampm}</p>
        <p className="text-xs text-green-600">Disponible · toca para reservar</p>
      </div>
      <span className="text-2xl">🟢</span>
    </button>
  )
}

// ─── Página Horarios ───────────────────────────────────────────────────────
export default function Horarios() {
  const { canchaId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const fecha = searchParams.get('fecha')

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)

  const cargarDisponibilidad = useCallback(() => {
    setLoading(true)
    getDisponibilidad(canchaId, fecha)
      .then((res) => setData(res.data))
      .catch(() => setError('Error al cargar horarios'))
      .finally(() => setLoading(false))
  }, [canchaId, fecha])

  const { joinCancha } = useSocket({
    reserva_confirmada: useCallback(() => cargarDisponibilidad(), [cargarDisponibilidad]),
    reserva_rechazada: useCallback(() => cargarDisponibilidad(), [cargarDisponibilidad]),
  })

  useEffect(() => {
    if (!fecha) { navigate('/'); return }
    cargarDisponibilidad()
  }, [fecha, cargarDisponibilidad])

  useEffect(() => {
    if (canchaId && fecha) joinCancha(Number(canchaId), fecha)
  }, [canchaId, fecha, joinCancha])

  const handleSelectSlot = (slot) => {
    navigate(`/reserva/${canchaId}?fecha=${fecha}&hora=${slot.hora_inicio}`)
  }

  const fechaLabel = fecha
    ? new Date(fecha + 'T12:00:00').toLocaleDateString('es-PE', {
        weekday: 'long', day: 'numeric', month: 'long',
      })
    : ''

  if (loading) return (
    <Layout title="Horarios">
      <div className="text-center py-16">
        <div className="text-4xl animate-bounce mb-3">⚽</div>
        <p className="text-gray-500">Cargando horarios...</p>
      </div>
    </Layout>
  )

  if (error) return (
    <Layout title="Horarios">
      <div className="card text-center py-10">
        <p className="text-red-500 mb-4">{error}</p>
        <button onClick={cargarDisponibilidad} className="btn-primary">Reintentar</button>
      </div>
    </Layout>
  )

  const disponibles = data?.slots?.filter(s => s.disponible).length || 0

  return (
    <Layout title="Horarios Disponibles">
      {/* Modal info cancha */}
      {showModal && (
        <ModalInfoCancha cancha={data?.cancha} onClose={() => setShowModal(false)} />
      )}

      {/* Info cancha con botón ℹ️ */}
      <div className="card mb-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-gray-900">{data?.cancha?.nombre}</h2>
              <button
                onClick={() => setShowModal(true)}
                className="w-6 h-6 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-700 transition-colors text-sm font-bold flex-shrink-0"
                title="Ver información de la cancha"
              >
                ℹ
              </button>
            </div>
            <p className="text-sm text-gray-500 capitalize">{fechaLabel}</p>
          </div>
          <div className="text-right">
            <p className="text-green-600 font-bold text-lg">
              S/ {Number(data?.cancha?.precio_por_hora).toFixed(2)}
            </p>
            <p className="text-xs text-gray-400">por hora</p>
          </div>
        </div>
      </div>

      {/* Leyenda */}
      <div className="flex gap-4 mb-4 text-sm">
        <span className="flex items-center gap-1"><span>🟢</span> {disponibles} disponibles</span>
        <span className="flex items-center gap-1"><span>🔴</span> Ocupados</span>
        <span className="ml-auto text-xs text-gray-400 flex items-center gap-1">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse inline-block"></span>
          En vivo
        </span>
      </div>

      {/* Slots */}
      <div className="space-y-3">
        {data?.slots?.map((slot) => (
          <SlotCard key={slot.hora_inicio} slot={slot} onSelect={handleSelectSlot} />
        ))}
      </div>

      {disponibles === 0 && (
        <div className="card text-center mt-6 py-8">
          <p className="text-4xl mb-3">😔</p>
          <p className="font-semibold text-gray-700">No hay horarios disponibles</p>
          <p className="text-sm text-gray-500 mt-1">Prueba con otra fecha</p>
          <button onClick={() => navigate('/')} className="btn-primary mt-4">
            Cambiar Fecha
          </button>
        </div>
      )}
    </Layout>
  )
}
