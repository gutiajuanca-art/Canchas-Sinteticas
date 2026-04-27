import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getCanchas, getPublicConfig } from '../lib/api'

const hoy = new Date().toISOString().split('T')[0]
const maxFecha = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

function CanchaCard({ cancha }) {
  const [expanded, setExpanded] = useState(false)
  const deportesList = cancha.deportes
    ? cancha.deportes.split(',').map(d => d.trim()).filter(Boolean)
    : []

  const fotos = cancha.fotos?.length > 0 ? cancha.fotos : cancha.foto_url ? [cancha.foto_url] : []

  return (
    <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100">
      {fotos.length > 0 ? (
        <div className="relative h-44 overflow-hidden">
          <img src={fotos[0]} alt={cancha.nombre} className="w-full h-full object-cover" />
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

      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1.5 py-3 text-sm font-semibold text-green-700 hover:bg-green-50 transition-colors border-t border-gray-100"
      >
        {expanded ? 'Ver menos ▲' : 'Ver más información ▼'}
      </button>

      {expanded && (
        <div className="border-t border-gray-100 p-4 space-y-4">
          {/* Galería adicional */}
          {fotos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {fotos.slice(1).map((url, i) => (
                <img key={i} src={url} alt={`Vista ${i + 2}`}
                  className="h-24 w-36 object-cover rounded-xl flex-shrink-0 border"
                />
              ))}
            </div>
          )}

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

export default function Home() {
  const navigate = useNavigate()
  const [canchas, setCanchas] = useState([])
  const [canchaId, setCanchaId] = useState(() => localStorage.getItem('canchaId') || '')
  const [fecha, setFecha] = useState(hoy)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [configData, setConfigData] = useState({})

  useEffect(() => {
    Promise.all([getCanchas(), getPublicConfig()])
      .then(([resCanchas, resConfig]) => {
        setCanchas(resCanchas.data)
        if (resCanchas.data.length > 0) {
          const saved = localStorage.getItem('canchaId')
          const isValid = resCanchas.data.some(c => String(c.id) === saved)
          const id = isValid ? saved : String(resCanchas.data[0].id)
          setCanchaId(id)
          localStorage.setItem('canchaId', id)
        }
        const map = {}
        ;(resConfig.data || []).forEach(e => { map[e.clave] = e.valor })
        setConfigData(map)
      })
      .catch(() => setError('Error al cargar canchas'))
      .finally(() => setLoading(false))
  }, [])

  const handleSubmit = () => {
    if (!canchaId || !fecha) return
    navigate(`/horarios/${canchaId}?fecha=${fecha}`)
  }

  const negocioNombre    = configData.negocio_nombre    || 'Canchas Sintéticas'
  const negocioUbicacion = configData.negocio_ubicacion || ''
  const negocioLogo      = configData.negocio_logo      || ''
  const yapeNumero    = configData.yape_numero || ''
  const negocioTel    = configData.negocio_telefono || configData.yape_numero || ''
  const whatsappText  = encodeURIComponent(
    `¡Reserva tu cancha fácil y rápido! 🏟️ https://canchas.rodosys.com`
  )

  // Iniciales del negocio para el fallback
  const iniciales = negocioNombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('')

  return (
    <Layout showBack={false}>
      {/* Hero */}
      <div className="bg-gradient-to-br from-green-500 to-green-700 rounded-2xl p-6 text-white mb-6 text-center shadow-lg">
        {/* Logo o iniciales */}
        <div className="flex justify-center mb-3">
          {negocioLogo ? (
            <img
              src={negocioLogo}
              alt={negocioNombre}
              style={{
                maxWidth: 120,
                height: 'auto',
                borderRadius: 12,
                boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
                background: 'rgba(255,255,255,0.12)',
              }}
            />
          ) : (
            <div style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: '#1B4332',
              boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 28,
              fontWeight: 800,
              color: '#fff',
              letterSpacing: 2,
              border: '3px solid rgba(255,255,255,0.2)',
            }}>
              {iniciales}
            </div>
          )}
        </div>
        {/* Nombre del negocio */}
        <p className="text-white font-bold text-lg tracking-wide mb-1 drop-shadow">
          {negocioNombre}
        </p>
        <h2 className="text-xl font-semibold mb-1 text-green-50">Reserva tu Cancha</h2>
        {negocioUbicacion && (
          <p className="text-green-100 text-sm font-medium">📍 {negocioUbicacion}</p>
        )}
        <p className="text-green-100 text-sm">Selecciona fecha y horario desde tu celular</p>

        {/* Botón compartir WhatsApp */}
        <a
          href={`https://wa.me/?text=${whatsappText}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 mt-4 bg-white/20 hover:bg-white/30 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
            <path d="M12 0C5.373 0 0 5.373 0 12c0 2.117.549 4.106 1.51 5.84L0 24l6.335-1.662A11.954 11.954 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.006-1.369l-.36-.214-3.732.979 1.001-3.645-.235-.374A9.818 9.818 0 0112 2.182c5.42 0 9.818 4.398 9.818 9.818S17.42 21.818 12 21.818z"/>
          </svg>
          Compartir en WhatsApp
        </a>
      </div>

      {loading ? (
        <div className="card text-center py-10">
          <div className="text-3xl animate-bounce mb-2">⚽</div>
          <p className="text-gray-500">Cargando...</p>
        </div>
      ) : error ? (
        <div className="card text-center py-8">
          <p className="text-red-500">{error}</p>
          <button onClick={() => window.location.reload()} className="btn-primary mt-4">Reintentar</button>
        </div>
      ) : (
        <>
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
                <select value={canchaId} onChange={(e) => { setCanchaId(e.target.value); localStorage.setItem('canchaId', e.target.value) }} className="input">
                  {canchas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button onClick={handleSubmit} disabled={!canchaId || !fecha} className="btn-primary">
              Ver Horarios Disponibles →
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-gray-900 text-lg">Nuestras Canchas</h2>
              <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded-full font-medium">
                {canchas.length} disponibles
              </span>
            </div>
            {canchas.map(cancha => <CanchaCard key={cancha.id} cancha={cancha} />)}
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

      {/* Footer */}
      <footer className="mt-8 pt-6 border-t border-gray-200 text-center space-y-1">
        <p className="font-bold text-gray-800 text-sm">{negocioNombre}</p>
        {negocioTel && (
          <p className="text-gray-500 text-xs">📱 {negocioTel}</p>
        )}
        {yapeNumero && yapeNumero !== negocioTel && (
          <p className="text-gray-500 text-xs">💜 Yape: {yapeNumero}</p>
        )}
        <p className="text-gray-400 text-xs mt-2">© 2026 {negocioNombre}. Todos los derechos reservados.</p>
      </footer>
    </Layout>
  )
}
