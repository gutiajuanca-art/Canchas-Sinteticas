import { useState, useEffect } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getDisponibilidad, crearReserva, getPublicConfig, marcarEfectivo, canjearPuntos, uploadComprobanteTemp } from '../lib/api'
import yapeImg from '../yape/yape.png'

const horaLabel = (h) => {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h12}:00 ${ampm}`
}

export default function Reserva() {
  const { canchaId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const fecha = searchParams.get('fecha')

  const horasParam = searchParams.get('horas')
  const horaParam  = searchParams.get('hora')
  const horas = horasParam
    ? horasParam.split(',').map(Number).sort((a, b) => a - b)
    : horaParam ? [Number(horaParam)] : []

  const clienteUser = (() => {
    try { return JSON.parse(localStorage.getItem('cliente_user') || 'null') } catch { return null }
  })()

  const [cancha, setCancha] = useState(null)
  const [slots, setSlots] = useState([])
  const [config, setConfig] = useState({})
  const [nombre, setNombre] = useState(clienteUser?.nombre || '')
  const [telefono, setTelefono] = useState(clienteUser?.celular || '')
  const [loadingCancha, setLoadingCancha] = useState(true)
  const [error, setError] = useState('')
  const [step, setStep] = useState('form')
  const [reservaCreada, setReservaCreada] = useState(null)
  const [metodoPago, setMetodoPago] = useState('yape')
  const [loadingEfectivo, setLoadingEfectivo] = useState(false)
  const [comprobanteFile, setComprobanteFile] = useState(null)
  const [comprobantePreview, setComprobantePreview] = useState(null)
  const [loadingYape, setLoadingYape] = useState(false)
  const [loadingCanje, setLoadingCanje] = useState(false)
  const puedeCanjer = horas.length === 1 && (clienteUser?.puntos || 0) >= 100

  useEffect(() => {
    if (!localStorage.getItem('cliente_token')) {
      navigate('/login', { state: { redirect: window.location.pathname + window.location.search } })
      return
    }
    if (!fecha || horas.length === 0) { navigate('/'); return }
    Promise.all([getDisponibilidad(canchaId, fecha), getPublicConfig()])
      .then(([resCancha, resConfig]) => {
        setCancha(resCancha.data.cancha)
        setSlots(resCancha.data.slots || [])
        const configMap = {}
        ;(resConfig.data || []).forEach(e => { configMap[e.clave] = e.valor })
        setConfig(configMap)
      })
      .catch(() => setError('Error al cargar datos'))
      .finally(() => setLoadingCancha(false))
  }, [canchaId, fecha])

  const fechaLabel = fecha
    ? new Date(fecha + 'T12:00:00').toLocaleDateString('es-PE', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : ''

  const getPrecioHora = (h) => {
    const slot = slots.find(s => s.hora_inicio === h)
    if (slot?.precio !== undefined) return Number(slot.precio)
    const cambioPrecio = Number(config.hora_cambio_precio || 18)
    if (h < cambioPrecio) return Number(config.precio_diurno || cancha?.precio_por_hora || 0)
    return Number(config.precio_nocturno || cancha?.precio_por_hora || 0)
  }

  const precioEstimado = cancha ? horas.reduce((sum, h) => sum + getPrecioHora(h), 0) : 0

  const handleCrearReserva = () => {
    if (!nombre.trim() || !telefono.trim()) {
      setError('Por favor completa todos los campos')
      return
    }
    if (telefono.replace(/\D/g, '').length < 9) {
      setError('Ingresa un número de celular válido')
      return
    }
    setError('')
    setStep('pago')
  }

  const yapeNumero = config.yape_numero || cancha?.yape_numero || '—'
  const yapeNombre = config.yape_nombre || 'Canchas Sintéticas'

  const handleSelectEfectivo = () => {
    setMetodoPago('efectivo')
    setError('')
  }

  const handleEfectivo = async () => {
    setLoadingEfectivo(true)
    setError('')
    try {
      const res = await crearReserva({
        cancha_id: Number(canchaId),
        cliente_nombre: nombre.trim(),
        telefono: telefono.trim(),
        fecha,
        slots: horas.map(h => ({ hora_inicio: h })),
        ...(clienteUser?.id ? { user_id: clienteUser.id } : {}),
      })
      await marcarEfectivo(res.data.id)
      setReservaCreada(res.data)
      setStep('efectivo_pendiente')
    } catch (err) {
      setError(err.response?.data?.message || 'Error al registrar la reserva')
    } finally {
      setLoadingEfectivo(false)
    }
  }

  const handleYapeConfirmar = async () => {
    if (!comprobanteFile) { setError('Selecciona el comprobante de pago'); return }
    setLoadingYape(true)
    setError('')
    try {
      const fd = new FormData()
      fd.append('comprobante', comprobanteFile)
      const uploadRes = await uploadComprobanteTemp(fd)
      const res = await crearReserva({
        cancha_id: Number(canchaId),
        cliente_nombre: nombre.trim(),
        telefono: telefono.trim(),
        fecha,
        slots: horas.map(h => ({ hora_inicio: h })),
        ...(clienteUser?.id ? { user_id: clienteUser.id } : {}),
        comprobante_url: uploadRes.data.url,
      })
      navigate(`/estado/${res.data.id}`)
    } catch (err) {
      setError(err.response?.data?.message || 'Error al procesar el pago')
    } finally {
      setLoadingYape(false)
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

  // ─── Paso efectivo_pendiente: confirmación efectivo ─────────────────────────
  if (step === 'efectivo_pendiente' && reservaCreada) {
    const horariosLabel = horas.length === 1
      ? `${horaLabel(horas[0])} – ${horaLabel(horas[0] + 1)}`
      : horas.map(h => horaLabel(h)).join(', ')
    return (
      <Layout title="Reserva Registrada">
        <div className="card space-y-5 text-center">
          <div className="text-5xl">✅</div>
          <h2 className="text-xl font-bold text-gray-900">¡Reserva Registrada!</h2>

          <div className="bg-green-50 rounded-xl p-4 text-left space-y-1.5 text-sm">
            <p><span className="text-gray-500">Cancha:</span> <strong>{cancha?.nombre}</strong></p>
            <p><span className="text-gray-500">Fecha:</span> <strong className="capitalize">{fechaLabel}</strong></p>
            <p><span className="text-gray-500">Horario:</span> <strong>{horariosLabel}</strong></p>
            <p><span className="text-gray-500">Monto:</span> <strong>S/ {precioEstimado.toFixed(2)}</strong></p>
            <p><span className="text-gray-500">Ref. #:</span> <strong>{reservaCreada.id}</strong></p>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-left space-y-2 text-sm">
            <p className="font-semibold text-yellow-800">📍 Acércate a pagar antes de tu horario reservado.</p>
            <p className="text-yellow-700">
              ⚠️ <strong>Importante:</strong> Tu horario no está confirmado hasta que realices el pago.
              Te recomendamos llegar con anticipación para asegurar tu cancha.
            </p>
            <p className="text-yellow-600 text-xs">
              Si no se realiza el pago, el horario quedará disponible para otros clientes.
            </p>
          </div>

          <p className="text-gray-500 text-sm">¡Te esperamos! 🏟️</p>

          <button
            onClick={() => navigate(`/estado/${reservaCreada.id}`)}
            className="btn-primary"
          >
            Ver estado de mi reserva →
          </button>
        </div>
      </Layout>
    )
  }

  // ─── Paso 2: Instrucciones de pago ─────────────────────────────────────────
  if (step === 'pago') {
    return (
      <Layout title="Instrucciones de Pago">
        <div className="card mb-4 border-green-200 bg-green-50">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-2xl">✅</span>
            <h2 className="font-bold text-green-800">Datos confirmados</h2>
          </div>
          <div className="space-y-1 text-sm text-gray-700">
            <p>🏟️ <strong>Cancha:</strong> {cancha?.nombre}</p>
            <p>📅 <strong>Fecha:</strong> {fechaLabel}</p>
            {horas.length === 1 ? (
              <p>🕐 <strong>Horario:</strong> {horaLabel(horas[0])} – {horaLabel(horas[0] + 1)}</p>
            ) : (
              <p>🕐 <strong>Horarios:</strong> {horas.map(h => horaLabel(h)).join(', ')}</p>
            )}
            <p>💰 <strong>Monto total:</strong> S/ {precioEstimado.toFixed(2)}</p>
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <button
            onClick={() => { setMetodoPago('yape'); setError('') }}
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
            onClick={handleSelectEfectivo}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
              metodoPago === 'efectivo'
                ? 'border-green-500 bg-green-50 text-green-700 shadow-sm'
                : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
            }`}
          >
            💵 En Efectivo
          </button>
        </div>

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
                  <p>Abre tu app Yape y envía <strong>S/ {precioEstimado.toFixed(2)}</strong> al número de arriba</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-purple-500 font-bold mt-0.5">2.</span>
                  <p>Toma captura de pantalla del comprobante de pago</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-purple-500 font-bold mt-0.5">3.</span>
                  <p>Sube el comprobante aquí abajo para confirmar tu reserva</p>
                </div>
              </div>
            </div>

            <div className="card mb-4">
              <label className="label">📷 Foto del comprobante Yape</label>
              <input
                type="file"
                accept="image/*"
                onChange={e => {
                  const file = e.target.files?.[0]
                  if (file) {
                    setComprobanteFile(file)
                    setComprobantePreview(URL.createObjectURL(file))
                  }
                }}
                className="block w-full text-sm text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100"
              />
              {comprobantePreview && (
                <img
                  src={comprobantePreview}
                  alt="Comprobante"
                  className="mt-3 rounded-xl max-h-48 object-contain w-full border border-gray-200"
                />
              )}
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm mb-4">
                ⚠️ {error}
              </div>
            )}

            <button
              onClick={handleYapeConfirmar}
              disabled={loadingYape || !comprobanteFile}
              className="btn-primary"
            >
              {loadingYape ? 'Subiendo y registrando...' : 'Confirmar pago con Yape →'}
            </button>
          </>
        )}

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
            <div className="card mb-4 border-orange-300 bg-orange-50">
              <p className="text-sm font-bold text-orange-800 flex items-center gap-2">
                ⏰ Llega con anticipación
              </p>
              <p className="text-sm text-orange-700 mt-1">
                Para asegurar tu reserva, realiza el pago con al menos{' '}
                <strong>1 hora de anticipación</strong> a tu horario.
              </p>
            </div>
            <div className="card mb-4">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-3xl">💵</span>
                <h3 className="font-bold text-lg text-gray-900">Pago en Efectivo</h3>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed">
                Acércate a la recepción y realiza tu pago de{' '}
                <strong className="text-gray-900">S/ {precioEstimado.toFixed(2)}</strong>{' '}
                en efectivo. El encargado confirmará tu reserva en el momento.
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm mb-4">
                ⚠️ {error}
              </div>
            )}

            <button onClick={handleEfectivo} disabled={loadingEfectivo} className="btn-primary">
              {loadingEfectivo ? 'Registrando reserva...' : 'Confirmar pago en efectivo →'}
            </button>
          </>
        )}
      </Layout>
    )
  }

  // ─── Paso 1: Formulario de datos ───────────────────────────────────────────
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
            <p className="text-gray-500">{horas.length > 1 ? 'Horarios' : 'Horario'}</p>
            {horas.length === 1 ? (
              <p className="font-bold text-gray-900">{horaLabel(horas[0])} – {horaLabel(horas[0] + 1)}</p>
            ) : (
              <p className="font-bold text-gray-900">{horas.length} horas</p>
            )}
          </div>
          <div>
            <p className="text-gray-500">Fecha</p>
            <p className="font-bold text-gray-900 capitalize">
              {new Date(fecha + 'T12:00:00').toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}
            </p>
          </div>
          <div>
            <p className="text-gray-500">Monto total</p>
            <p className="font-bold text-green-700 text-lg">S/ {precioEstimado.toFixed(2)}</p>
          </div>
        </div>
        {horas.length > 1 && (
          <div className="mt-3 pt-3 border-t border-green-200">
            <p className="text-xs text-gray-500">Horas: {horas.map(h => horaLabel(h)).join(', ')}</p>
          </div>
        )}
      </div>

      {/* Banner canje de puntos (solo para reserva de 1 hora) */}
      {puedeCanjer && (
        <div className="card mb-4 bg-amber-50 border-amber-300">
          <div className="flex items-start gap-3">
            <span className="text-2xl">⭐</span>
            <div className="flex-1">
              <p className="font-bold text-amber-800 text-sm">¡Tienes 100 puntos!</p>
              <p className="text-xs text-amber-700 mt-0.5">Puedes reservar esta hora <strong>gratis</strong>.</p>
              <p className="text-xs text-amber-600 mt-1">Tienes {clienteUser.puntos} puntos disponibles.</p>
            </div>
          </div>
          <button
            onClick={async () => {
              setLoadingCanje(true); setError('')
              try {
                const resReserva = await crearReserva({
                  cancha_id: Number(canchaId),
                  cliente_nombre: nombre.trim() || clienteUser.nombre,
                  telefono: telefono.trim() || clienteUser.celular,
                  fecha,
                  slots: [{ hora_inicio: horas[0] }],
                  user_id: clienteUser.id,
                })
                await canjearPuntos(resReserva.data.id)
                navigate(`/estado/${resReserva.data.id}`)
              } catch (err) {
                const msg = err.response?.data?.message
                setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Error al canjear')
              } finally { setLoadingCanje(false) }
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
          disabled={!nombre || !telefono}
          className="btn-primary"
        >
          {`Continuar con el Pago${horas.length > 1 ? ` (${horas.length} horas)` : ''} →`}
        </button>
      </div>
    </Layout>
  )
}
