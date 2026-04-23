import { useState, useEffect } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getDisponibilidad, crearReserva, getPublicConfig, marcarEfectivo, canjearPuntos } from '../lib/api'
import yapeImg from '../yape/yape.png'

export default function Reserva() {
  const { canchaId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const fecha = searchParams.get('fecha')
  const hora = Number(searchParams.get('hora'))

  const clienteUser = (() => {
    try { return JSON.parse(localStorage.getItem('cliente_user') || 'null') } catch { return null }
  })()

  const [cancha, setCancha] = useState(null)
  const [config, setConfig] = useState({})
  const [nombre, setNombre] = useState(clienteUser?.nombre || '')
  const [telefono, setTelefono] = useState(clienteUser?.celular || '')
  const [loading, setLoading] = useState(false)
  const [loadingCancha, setLoadingCancha] = useState(true)
  const [error, setError] = useState('')
  const [step, setStep] = useState('form')
  const [reservaCreada, setReservaCreada] = useState(null)
  const [metodoPago, setMetodoPago] = useState('yape')
  const [loadingEfectivo, setLoadingEfectivo] = useState(false)
  const [loadingCanje, setLoadingCanje] = useState(false)
  const puedeCanjer = (clienteUser?.puntos || 0) >= 100

  useEffect(() => {
    if (!localStorage.getItem('cliente_token')) {
      navigate('/login', { state: { redirect: window.location.pathname + window.location.search } })
      return
    }
    if (!fecha || !hora) { navigate('/'); return }
    Promise.all([
      getDisponibilidad(canchaId, fecha),
      getPublicConfig(),
    ])
      .then(([resCancha, resConfig]) => {
        setCancha(resCancha.data.cancha)
        setConfig(resConfig.data)
      })
      .catch(() => setError('Error al cargar datos'))
      .finally(() => setLoadingCancha(false))
  }, [canchaId, fecha, hora])

  const horaLabel = (h) => {
    const ampm = h >= 12 ? 'PM' : 'AM'
    const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
    return `${h12}:00 ${ampm}`
  }

  const fechaLabel = fecha
    ? new Date(fecha + 'T12:00:00').toLocaleDateString('es-PE', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : ''

  const handleCrearReserva = async () => {
    if (!nombre.trim() || !telefono.trim()) {
      setError('Por favor completa todos los campos')
      return
    }
    if (telefono.replace(/\D/g, '').length < 9) {
      setError('Ingresa un número de celular válido')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await crearReserva({
        cancha_id: Number(canchaId),
        cliente_nombre: nombre.trim(),
        telefono: telefono.trim(),
        fecha,
        hora_inicio: hora,
        ...(clienteUser?.id ? { user_id: clienteUser.id } : {}),
      })
      setReservaCreada(res.data)
      setStep('pago')
    } catch (err) {
      const msg = err.response?.data?.message || 'Error al crear la reserva'
      setError(Array.isArray(msg) ? msg.join(', ') : msg)
    } finally {
      setLoading(false)
    }
  }

  // Número y nombre del titular vienen de configuración (con fallback a cancha)
  const yapeNumero = config.yape_numero || cancha?.yape_numero || '—'
  const yapeNombre = config.yape_nombre || 'Canchas Sintéticas'

  const handleEfectivo = async () => {
    setLoadingEfectivo(true)
    try {
      await marcarEfectivo(reservaCreada.id)
    } catch {
      // Si ya fue procesada o falla la red, igual navegamos
    } finally {
      setLoadingEfectivo(false)
      navigate(`/estado/${reservaCreada.id}`)
    }
  }

  if (loadingCancha) return (
    <Layout title="Confirmar Reserva">
      <div className="text-center py-16">
        <div className="text-4xl animate-bounce mb-3">⚽</div>
        <p className="text-gray-500">Cargando...</p>
      </div>
    </Layout>
  )

  // ─── Paso 2: Instrucciones de pago ────────────────────────────────────────
  if (step === 'pago' && reservaCreada) {
    return (
      <Layout title="Instrucciones de Pago">
        {/* Resumen reserva */}
        <div className="card mb-4 border-green-200 bg-green-50">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-2xl">✅</span>
            <h2 className="font-bold text-green-800">¡Reserva Creada!</h2>
          </div>
          <div className="space-y-1 text-sm text-gray-700">
            <p>📋 <strong>ID:</strong> #{reservaCreada.id}</p>
            <p>🏟️ <strong>Cancha:</strong> {cancha?.nombre}</p>
            <p>📅 <strong>Fecha:</strong> {fechaLabel}</p>
            <p>🕐 <strong>Horario:</strong> {horaLabel(hora)} – {horaLabel(hora + 1)}</p>
            <p>💰 <strong>Monto:</strong> S/ {Number(reservaCreada.monto).toFixed(2)}</p>
          </div>
        </div>

        {/* Selector de método de pago */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setMetodoPago('yape')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
              metodoPago === 'yape'
                ? 'border-purple-500 bg-purple-50 text-purple-700 shadow-sm'
                : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
            }`}
          >
            <img src={yapeImg} alt="Yape" className="w-5 h-5 object-contain" />
            Pagar con Yape
          </button>
          <button
            onClick={() => setMetodoPago('efectivo')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
              metodoPago === 'efectivo'
                ? 'border-green-500 bg-green-50 text-green-700 shadow-sm'
                : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
            }`}
          >
            💵 En Efectivo
          </button>
        </div>

        {/* ── Yape ── */}
        {metodoPago === 'yape' && (
          <>
            <div className="card mb-4">
              <div className="flex items-center gap-3 mb-4">
                <img src={yapeImg} alt="Yape" className="w-11 h-11 object-contain" />
                <h3 className="font-bold text-lg">Pagar por Yape</h3>
              </div>

              <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4 text-center mb-4">
                <p className="text-xs text-gray-500 mb-1">Número Yape</p>
                <p className="text-3xl font-bold text-purple-700 tracking-widest">{yapeNumero}</p>
                <p className="text-sm text-gray-600 mt-1">A nombre de: <strong>{yapeNombre}</strong></p>
              </div>

              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex items-start gap-2">
                  <span className="text-purple-500 font-bold mt-0.5">1.</span>
                  <p>Abre tu app Yape y envía <strong>S/ {Number(reservaCreada.monto).toFixed(2)}</strong> al número de arriba</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-purple-500 font-bold mt-0.5">2.</span>
                  <p>Toma captura de pantalla del comprobante de pago</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-purple-500 font-bold mt-0.5">3.</span>
                  <p>Sube el comprobante en el siguiente paso para confirmar tu reserva</p>
                </div>
              </div>
            </div>

            <button
              onClick={() => navigate(`/comprobante/${reservaCreada.id}`)}
              className="btn-primary"
            >
              Subir Comprobante de Pago →
            </button>
          </>
        )}

        {/* ── Efectivo ── */}
        {metodoPago === 'efectivo' && (
          <>
            <div className="card mb-4 border-amber-200 bg-amber-50">
              <div className="flex items-start gap-3 mb-3">
                <span className="text-2xl mt-0.5">⚠️</span>
                <div>
                  <h3 className="font-bold text-amber-800 text-base leading-tight">
                    Solo para clientes presentes en el local
                  </h3>
                  <p className="text-sm text-amber-700 mt-1">
                    Esta opción es únicamente para clientes que se encuentran físicamente en el local.
                  </p>
                </div>
              </div>
            </div>

            <div className="card mb-4">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-3xl">💵</span>
                <h3 className="font-bold text-lg text-gray-900">Pago en Efectivo</h3>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed">
                Acércate a la recepción y realiza tu pago de{' '}
                <strong className="text-gray-900">S/ {Number(reservaCreada.monto).toFixed(2)}</strong>{' '}
                en efectivo. El encargado confirmará tu reserva en el momento.
              </p>
              <div className="mt-3 flex items-center gap-2 text-xs text-gray-500 bg-gray-50 rounded-lg p-2.5">
                <span>📋</span>
                <span>Menciona tu ID de reserva: <strong className="text-gray-700">#{reservaCreada.id}</strong></span>
              </div>
            </div>

            <button
              onClick={handleEfectivo}
              disabled={loadingEfectivo}
              className="btn-primary"
            >
              {loadingEfectivo ? 'Registrando...' : 'Confirmar y Ver Estado de Reserva →'}
            </button>
          </>
        )}
      </Layout>
    )
  }

  // ─── Paso 1: Formulario de datos ──────────────────────────────────────────
  return (
    <Layout title="Confirmar Reserva">
      {/* Resumen del horario */}
      <div className="card mb-4 bg-green-50 border-green-200">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-gray-500">Cancha</p>
            <p className="font-bold text-gray-900">{cancha?.nombre}</p>
          </div>
          <div>
            <p className="text-gray-500">Horario</p>
            <p className="font-bold text-gray-900">{horaLabel(hora)} – {horaLabel(hora + 1)}</p>
          </div>
          <div>
            <p className="text-gray-500">Fecha</p>
            <p className="font-bold text-gray-900 capitalize">
              {new Date(fecha + 'T12:00:00').toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}
            </p>
          </div>
          <div>
            <p className="text-gray-500">Monto</p>
            <p className="font-bold text-green-700 text-lg">S/ {Number(cancha?.precio_por_hora || 0).toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* Banner canje de puntos */}
      {puedeCanjer && (
        <div className="card mb-4 bg-amber-50 border-amber-300">
          <div className="flex items-start gap-3">
            <span className="text-2xl">⭐</span>
            <div className="flex-1">
              <p className="font-bold text-amber-800 text-sm">¡Tienes 100 puntos!</p>
              <p className="text-xs text-amber-700 mt-0.5">
                Puedes reservar esta hora <strong>gratis</strong> usando tus puntos acumulados.
              </p>
              <p className="text-xs text-amber-600 mt-1">Tienes {clienteUser.puntos} puntos disponibles.</p>
            </div>
          </div>
          <button
            onClick={async () => {
              setLoadingCanje(true)
              setError('')
              try {
                const resReserva = await crearReserva({
                  cancha_id: Number(canchaId),
                  cliente_nombre: nombre.trim() || clienteUser.nombre,
                  telefono: telefono.trim() || clienteUser.celular,
                  fecha,
                  hora_inicio: hora,
                  user_id: clienteUser.id,
                })
                await canjearPuntos(resReserva.data.id)
                setReservaCreada({ ...resReserva.data, monto: 0 })
                setStep('pago')
              } catch (err) {
                const msg = err.response?.data?.message
                setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Error al canjear')
              } finally {
                setLoadingCanje(false)
              }
            }}
            disabled={loadingCanje}
            className="mt-3 w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors"
          >
            {loadingCanje ? 'Canjeando...' : '⭐ Usar 100 puntos y reservar gratis'}
          </button>
        </div>
      )}

      {/* Formulario */}
      <div className="card space-y-4">
        <h3 className="font-bold text-gray-900">Tus Datos</h3>

        <div>
          <label className="label">👤 Nombre completo</label>
          <input
            type="text"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            placeholder="Ej: Juan Pérez"
            className="input"
            autoComplete="name"
          />
        </div>

        <div>
          <label className="label">📱 Celular</label>
          <input
            type="tel"
            value={telefono}
            onChange={e => setTelefono(e.target.value)}
            placeholder="Ej: 987654321"
            className="input"
            autoComplete="tel"
            maxLength={12}
          />
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm">
            ⚠️ {error}
          </div>
        )}

        <button
          onClick={handleCrearReserva}
          disabled={loading || !nombre || !telefono}
          className="btn-primary"
        >
          {loading ? 'Creando reserva...' : 'Reservar y Ver Instrucciones de Pago →'}
        </button>
      </div>
    </Layout>
  )
}
