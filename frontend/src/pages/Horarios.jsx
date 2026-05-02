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
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Galería de fotos */}
        {((cancha.fotos && cancha.fotos.length > 0) || cancha.foto_url) && (
          <div className="flex gap-2 overflow-x-auto mb-4">
            {(cancha.fotos && cancha.fotos.length > 0
              ? cancha.fotos
              : [cancha.foto_url]
            ).map((url, i) => (
              <img key={i} src={url} alt={`${cancha.nombre} ${i + 1}`}
                className="h-40 rounded-xl object-cover flex-shrink-0"
                style={{ width: cancha.fotos?.length > 1 ? '70%' : '100%' }}
              />
            ))}
          </div>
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
                  <span key={d.trim()} className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full font-medium">
                    {d.trim()}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="bg-gray-50 rounded-xl p-3 flex items-center justify-between">
            <span className="text-sm text-gray-600">Precio por hora</span>
            <span className="text-lg font-bold text-green-700">S/ {Number(cancha.precio_por_hora).toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function formatHora(h) {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h12}:00`
}

function SlotTile({ slot, selected, onToggle, index }) {
  const desde = formatHora(slot.hora_inicio)
  const hasta = formatHora(slot.hora_fin)
  const ampm  = slot.hora_fin >= 12 ? 'PM' : 'AM'
  const precio = slot.precio ? Number(slot.precio) : null

  if (!slot.disponible) {
    return (
      <div
        className="slot-tile slot-ocupado rounded-2xl p-3 flex flex-col items-center justify-center text-center select-none"
        style={{ animationDelay: `${index * 30}ms` }}
      >
        <span className="text-lg mb-0.5">🔴</span>
        <p className="text-xs font-bold text-red-600 leading-tight">{desde}</p>
        <p className="text-xs text-red-400 leading-tight">{hasta} {ampm}</p>
        <p className="text-[10px] text-red-400 mt-1 font-medium uppercase tracking-wide">Ocupado</p>
        {precio !== null && (
          <p className="text-[10px] font-bold mt-0.5 text-red-400">S/ {precio.toFixed(2)}</p>
        )}
      </div>
    )
  }

  return (
    <button
      onClick={() => onToggle(slot.hora_inicio)}
      className={`slot-tile rounded-2xl p-3 flex flex-col items-center justify-center text-center transition-all active:scale-95 ${
        selected ? 'slot-seleccionado' : 'slot-libre hover:scale-105'
      }`}
      style={{ animationDelay: `${index * 30}ms` }}
    >
      <span className="text-lg mb-0.5">{selected ? '✅' : '🟢'}</span>
      <p className={`text-xs font-bold leading-tight ${selected ? 'text-white' : 'text-green-800'}`}>{desde}</p>
      <p className={`text-xs leading-tight ${selected ? 'text-green-100' : 'text-green-700'}`}>{hasta} {ampm}</p>
      {slot.tarifa_label ? (
        <span className={`text-[9px] mt-1 px-1.5 py-0.5 rounded-full font-semibold uppercase tracking-wide ${
          selected ? 'bg-white/20 text-white' : 'bg-green-700 text-white'
        }`}>
          {slot.tarifa_label}
        </span>
      ) : (
        <p className={`text-[10px] mt-1 font-semibold uppercase tracking-wide ${selected ? 'text-green-100' : 'text-green-600'}`}>
          {selected ? 'Selec.' : 'Libre'}
        </p>
      )}
      {precio !== null && (
        <p className={`text-[10px] font-bold mt-0.5 ${selected ? 'text-green-200' : 'text-green-700'}`}>
          S/ {precio.toFixed(2)}
        </p>
      )}
    </button>
  )
}

export default function Horarios() {
  const { canchaId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const fecha = searchParams.get('fecha')

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [selectedHoras, setSelectedHoras] = useState(new Set())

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

  const toggleSlot = (hora) => {
    setSelectedHoras(prev => {
      const next = new Set(prev)
      next.has(hora) ? next.delete(hora) : next.add(hora)
      return next
    })
  }

  const handleContinuar = () => {
    if (selectedHoras.size === 0) return
    const horasOrdenadas = [...selectedHoras].sort((a, b) => a - b).join(',')
    navigate(`/reserva/${canchaId}?fecha=${fecha}&horas=${horasOrdenadas}`)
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
  const ocupados    = (data?.slots?.length || 0) - disponibles
  const precioTotal = data?.slots
    ? [...selectedHoras].reduce((sum, hora) => {
        const slot = data.slots.find(s => s.hora_inicio === hora)
        return sum + (slot ? Number(slot.precio ?? data.cancha?.precio_por_hora ?? 0) : 0)
      }, 0)
    : 0

  const hoy = new Date().toISOString().split('T')[0]
  const isHoy = fecha === hoy
  const sinHorariosHoy = isHoy && (!data?.slots?.length || !data?.slots?.some(s => s.disponible))
  const manana = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  return (
    <Layout title="Horarios Disponibles">
      {showModal && <ModalInfoCancha cancha={data?.cancha} onClose={() => setShowModal(false)} />}

      {/* Info cancha */}
      <div className="card mb-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-gray-900">{data?.cancha?.nombre}</h2>
              <button
                onClick={() => setShowModal(true)}
                className="w-6 h-6 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 text-sm font-bold"
              >
                ℹ
              </button>
            </div>
            <p className="text-sm text-gray-500 capitalize">{fechaLabel}</p>
          </div>
          <div className="text-right">
            {data?.slots && (() => {
              const precios = [...new Set(data.slots.map(s => Number(s.precio ?? data.cancha?.precio_por_hora ?? 0)))]
              const min = Math.min(...precios)
              const max = Math.max(...precios)
              return (
                <>
                  <p className="text-green-600 font-bold text-lg">
                    {min === max ? `S/ ${min.toFixed(2)}` : `S/ ${min.toFixed(2)}–${max.toFixed(2)}`}
                  </p>
                  <p className="text-xs text-gray-400">por hora</p>
                </>
              )
            })()}
          </div>
        </div>
      </div>

      {/* Leyenda */}
      <div className="flex items-center gap-4 mb-4 text-sm">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 bg-green-500 rounded-full inline-block"></span>
          <span className="text-gray-700 font-medium">{disponibles} libres</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 bg-red-400 rounded-full inline-block"></span>
          <span className="text-gray-500">{ocupados} ocupados</span>
        </span>
        <span className="ml-auto text-xs text-gray-400 flex items-center gap-1">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse inline-block"></span>
          En vivo
        </span>
      </div>

      {selectedHoras.size > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-2.5 mb-4 flex items-center justify-between text-sm">
          <span className="text-green-700 font-medium">{selectedHoras.size} hora{selectedHoras.size > 1 ? 's' : ''} seleccionada{selectedHoras.size > 1 ? 's' : ''}</span>
          <span className="font-bold text-green-800">Total: S/ {precioTotal.toFixed(2)}</span>
        </div>
      )}

      {/* Sin horarios disponibles hoy */}
      {sinHorariosHoy && (
        <div className="card text-center py-8 mb-4">
          <p className="text-3xl mb-2">🌙</p>
          <p className="text-gray-600 font-medium">No hay horarios disponibles para hoy.</p>
          <p className="text-gray-400 text-sm mt-1 mb-4">Puedes reservar para mañana 📅</p>
          <button
            onClick={() => navigate(`/horarios/${canchaId}?fecha=${manana}`)}
            className="btn-primary"
          >
            Ver horarios de mañana
          </button>
        </div>
      )}

      {/* Grid de slots — con espacio extra abajo para el botón sticky */}
      <div className="slots-grid mb-24">
        {data?.slots?.map((slot, i) => (
          <SlotTile
            key={slot.hora_inicio}
            slot={slot}
            selected={selectedHoras.has(slot.hora_inicio)}
            onToggle={toggleSlot}
            index={i}
          />
        ))}
      </div>

      {disponibles === 0 && (
        <div className="card text-center mt-6 py-8">
          <p className="text-4xl mb-3">😔</p>
          <p className="font-semibold text-gray-700">No hay horarios disponibles</p>
          <p className="text-sm text-gray-500 mt-1">Prueba con otra fecha</p>
          <button onClick={() => navigate('/')} className="btn-primary mt-4">Cambiar Fecha</button>
        </div>
      )}

      {/* Botón Siguiente — sticky */}
      {selectedHoras.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-100 shadow-lg z-20">
          <div className="max-w-lg mx-auto">
            <button
              onClick={handleContinuar}
              className="btn-primary flex items-center justify-between"
            >
              <span>Continuar con {selectedHoras.size} hora{selectedHoras.size > 1 ? 's' : ''}</span>
              <span className="font-bold">S/ {precioTotal.toFixed(2)} →</span>
            </button>
          </div>
        </div>
      )}

      <style>{`
        .slots-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
        }
        @media (max-width: 360px) {
          .slots-grid { grid-template-columns: repeat(2, 1fr); }
        }
        .slot-tile {
          animation: fadeSlot 0.35s ease both;
        }
        @keyframes fadeSlot {
          from { opacity: 0; transform: translateY(10px) scale(0.95); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .slot-libre {
          background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
          border: 2px solid #86efac;
          box-shadow: 0 2px 6px rgba(34,197,94,0.12);
        }
        .slot-libre:hover {
          background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%);
          border-color: #4ade80;
          box-shadow: 0 4px 12px rgba(34,197,94,0.22);
        }
        .slot-seleccionado {
          background: linear-gradient(135deg, #16a34a 0%, #15803d 100%);
          border: 2px solid #15803d;
          box-shadow: 0 4px 12px rgba(22,163,74,0.35);
        }
        .slot-ocupado {
          background: #fef2f2;
          border: 2px solid #fecaca;
          opacity: 0.65;
          cursor: not-allowed;
        }
      `}</style>
    </Layout>
  )
}
