import { useState, useEffect } from 'react'
import Layout from '../components/Layout'
import { getCanchas } from '../lib/api'

// ─── Card colapsable de cancha ─────────────────────────────────────────────
function CanchaCard({ cancha }) {
  const [expanded, setExpanded] = useState(false)

  const deportesList = cancha.deportes
    ? cancha.deportes.split(',').map(d => d.trim()).filter(Boolean)
    : []

  return (
    <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100">
      {/* ── Cabecera siempre visible ── */}
      <div>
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
      </div>

      {/* ── Botón expandir / colapsar ── */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1.5 py-3 text-sm font-semibold text-green-700 hover:bg-green-50 transition-colors border-t border-gray-100"
      >
        {expanded ? 'Ver menos ▲' : 'Ver más información ▼'}
      </button>

      {/* ── Detalle expandido ── */}
      {expanded && (
        <div className="border-t border-gray-100 p-4 space-y-4">
          {/* Foto grande (solo si no se mostró arriba como portada plena) */}
          {!cancha.foto_url && (
            <div className="bg-gradient-to-br from-green-100 to-green-200 rounded-xl h-36 flex items-center justify-center">
              <span className="text-6xl">🏟️</span>
            </div>
          )}

          {/* Chips de info */}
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

          {/* Deportes */}
          {deportesList.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Deportes disponibles</p>
              <div className="flex flex-wrap gap-1.5">
                {deportesList.map(d => (
                  <span
                    key={d}
                    className="text-xs bg-yellow-50 text-yellow-800 border border-yellow-200 px-2.5 py-1 rounded-full font-medium"
                  >
                    🏅 {d}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Descripción */}
          {cancha.descripcion && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Descripción</p>
              <p className="text-sm text-gray-600 leading-relaxed">{cancha.descripcion}</p>
            </div>
          )}

          {/* Precio destacado */}
          <div className="bg-green-50 rounded-xl p-3 flex items-center justify-between border border-green-100">
            <span className="text-sm text-green-800 font-medium">Precio por hora</span>
            <span className="text-xl font-bold text-green-700">S/ {Number(cancha.precio_por_hora).toFixed(2)}</span>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Página Canchas ────────────────────────────────────────────────────────
export default function Canchas() {
  const [canchas, setCanchas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getCanchas()
      .then(res => setCanchas(res.data))
      .catch(() => setError('Error al cargar canchas'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <Layout>
      {/* Hero */}
      <div className="bg-gradient-to-br from-green-500 to-green-700 rounded-2xl p-6 text-white mb-6 text-center shadow-lg">
        <div className="text-5xl mb-3">🏟️</div>
        <h2 className="text-2xl font-bold mb-1">Nuestras Canchas</h2>
        <p className="text-green-100 text-sm">Toda la información de nuestras instalaciones</p>
      </div>

      {loading ? (
        <div className="card text-center py-10">
          <div className="text-3xl animate-bounce mb-2">⚽</div>
          <p className="text-gray-500">Cargando canchas...</p>
        </div>
      ) : error ? (
        <div className="card text-center py-8">
          <p className="text-red-500">{error}</p>
          <button onClick={() => window.location.reload()} className="btn-primary mt-4">
            Reintentar
          </button>
        </div>
      ) : canchas.length === 0 ? (
        <div className="card text-center py-10">
          <p className="text-4xl mb-3">🏟️</p>
          <p className="text-gray-500">No hay canchas disponibles</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="font-bold text-gray-900 text-lg">Instalaciones</h3>
            <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded-full font-medium">
              {canchas.length} canchas
            </span>
          </div>
          {canchas.map(cancha => (
            <CanchaCard key={cancha.id} cancha={cancha} />
          ))}
        </div>
      )}
    </Layout>
  )
}
