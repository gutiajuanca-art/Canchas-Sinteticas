import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getCanchas } from '../lib/api'

const hoy = new Date().toISOString().split('T')[0]
const maxFecha = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  .toISOString()
  .split('T')[0]

// ─── Card de cancha (colapsable, sin botón reservar) ──────────────────────
function CanchaCard({ cancha }) {
  const [expanded, setExpanded] = useState(false)

  const deportesList = cancha.deportes
    ? cancha.deportes.split(',').map(d => d.trim()).filter(Boolean)
    : []

  return (
    <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100">
      {/* Foto o placeholder */}
      {cancha.foto_url ? (
        <div className="relative h-44 overflow-hidden">
          <img
            src={cancha.foto_url}
            alt={cancha.nombre}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end p-4">
            <div className="flex items-end justify-between w-full">
              <div>
                <h3 className="text-white font-bold text-lg leading-tight">{cancha.nombre}</h3>
                {deportesList.length > 0 && !expanded && (
                  <p className="text-white/80 text-xs mt-0.5">{deportesList.join(' · ')}</p>
                )}
              </div>
              <div className="text-right flex-shrink-0 ml-2">
                <p className="text-white font-bold text-xl">S/ {Number(cancha.precio_por_hora).toFixed(2)}</p>
                <p className="text-white/70 text-xs">por hora</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative h-32 bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-between px-5">
          <div>
            <p className="text-4xl mb-1">🏟️</p>
            <h3 className="text-white font-bold text-lg">{cancha.nombre}</h3>
            {deportesList.length > 0 && !expanded && (
              <p className="text-green-100 text-xs">{deportesList.join(' · ')}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-white font-bold text-2xl">S/ {Number(cancha.precio_por_hora).toFixed(2)}</p>
            <p className="text-green-200 text-xs">por hora</p>
          </div>
        </div>
      )}

      {/* Botón expandir / colapsar */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1.5 py-3 text-sm font-semibold text-green-700 hover:bg-green-50 transition-colors border-t border-gray-100"
      >
        {expanded ? 'Ver menos ▲' : 'Ver más información ▼'}
      </button>

      {/* Detalle expandido */}
      {expanded && (
        <div className="border-t border-gray-100 p-4 space-y-4">
          {(cancha.tipo_cesped || cancha.dimensiones || cancha.capacidad) && (
            <div className="flex flex-wrap gap-2">
              {cancha.tipo_cesped && (
                <span className="inline-flex items-center gap-1 text-xs bg-green-50 text-green-800 border border-green-200 px-3 py-1.5 rounded-full font-medium">
                  🌿 {cancha.tipo_cesped}
                </span>
              )}
              {cancha.dimensiones && (
                <span className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-800 border border-blue-200 px-3 py-1.5 rounded-full font-medium">
                  📐 {cancha.dimensiones}
                </span>
              )}
              {cancha.capacidad && (
                <span className="inline-flex items-center gap-1 text-xs bg-purple-50 text-purple-800 border border-purple-200 px-3 py-1.5 rounded-full font-medium">
                  👥 {cancha.capacidad}
                </span>
              )}
            </div>
          )}

          {deportesList.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Deportes disponibles</p>
              <div className="flex flex-wrap gap-1.5">
                {deportesList.map(d => (
                  <span key={d} className="text-xs bg-yellow-50 text-yellow-800 border border-yellow-200 px-2.5 py-1 rounded-full font-medium">
                    🏅 {d}
                  </span>
                ))}
              </div>
            </div>
          )}

          {cancha.descripcion && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Descripción</p>
              <p className="text-sm text-gray-600 leading-relaxed">{cancha.descripcion}</p>
            </div>
          )}

          <div className="bg-green-50 rounded-xl p-3 flex items-center justify-between border border-green-100">
            <span className="text-sm text-green-800 font-medium">Precio por hora</span>
            <span className="text-xl font-bold text-green-700">S/ {Number(cancha.precio_por_hora).toFixed(2)}</span>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Página Home ───────────────────────────────────────────────────────────
export default function Home() {
  const navigate = useNavigate()
  const [canchas, setCanchas] = useState([])
  const [canchaId, setCanchaId] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getCanchas()
      .then((res) => {
        setCanchas(res.data)
        if (res.data.length > 0) setCanchaId(String(res.data[0].id))
      })
      .catch(() => setError('Error al cargar canchas'))
      .finally(() => setLoading(false))
  }, [])

  const handleSubmit = () => {
    if (!canchaId || !fecha) return
    navigate(`/horarios/${canchaId}?fecha=${fecha}`)
  }

  return (
    <Layout showBack={false}>
      {/* Hero */}
      <div className="bg-gradient-to-br from-green-500 to-green-700 rounded-2xl p-6 text-white mb-6 text-center shadow-lg">
        <div className="text-5xl mb-3">🏟️</div>
        <h2 className="text-2xl font-bold mb-1">Reserva tu Cancha</h2>
        <p className="text-green-100 text-sm">Selecciona fecha y horario desde tu celular</p>
      </div>

      {loading ? (
        <div className="card text-center py-10">
          <div className="text-3xl animate-bounce mb-2">⚽</div>
          <p className="text-gray-500">Cargando...</p>
        </div>
      ) : error ? (
        <div className="card text-center py-8">
          <p className="text-red-500">{error}</p>
          <button onClick={() => window.location.reload()} className="btn-primary mt-4">
            Reintentar
          </button>
        </div>
      ) : (
        <>
          {/* Selector rápido de fecha */}
          <div className="card space-y-4 mb-6">
            <h3 className="font-semibold text-gray-900 text-sm">Buscar disponibilidad</h3>
            <div>
              <label className="label">📅 Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                min={hoy}
                max={maxFecha}
                className="input"
              />
            </div>
            {canchas.length > 1 && (
              <div>
                <label className="label">⚽ Cancha</label>
                <select
                  value={canchaId}
                  onChange={(e) => setCanchaId(e.target.value)}
                  className="input"
                >
                  {canchas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} — S/ {Number(c.precio_por_hora).toFixed(2)}/hr
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              onClick={handleSubmit}
              disabled={!canchaId || !fecha}
              className="btn-primary"
            >
              Ver Horarios Disponibles →
            </button>
          </div>

          {/* Ver Canchas */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-gray-900 text-lg">Nuestras Canchas</h2>
              <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded-full font-medium">
                {canchas.length} disponibles
              </span>
            </div>

            {canchas.map(cancha => (
              <CanchaCard key={cancha.id} cancha={cancha} />
            ))}
          </div>
        </>
      )}

      {/* Info rápida */}
      <div className="mt-6 grid grid-cols-3 gap-3 text-center text-sm">
        <div className="card py-4">
          <div className="text-2xl mb-1">⚡</div>
          <p className="text-gray-600 text-xs font-medium">Reserva en minutos</p>
        </div>
        <div className="card py-4">
          <div className="text-2xl mb-1">💳</div>
          <p className="text-gray-600 text-xs font-medium">Pago por Yape</p>
        </div>
        <div className="card py-4">
          <div className="text-2xl mb-1">✅</div>
          <p className="text-gray-600 text-xs font-medium">Confirmación al instante</p>
        </div>
      </div>
    </Layout>
  )
}
