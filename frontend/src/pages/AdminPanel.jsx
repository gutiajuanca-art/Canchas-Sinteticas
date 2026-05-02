import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getTodasReservas, aprobarReserva, rechazarReserva, eliminarReserva,
  getAllCanchasAdmin, crearCancha, actualizarCancha, toggleCancha,
  getAdminConfig, updateConfig, changeAdminPassword, uploadLogo,
  uploadCanchaFoto, bloquearSlot, getMatrizDisponibilidad,
  getUsuarios, getUsuarioPassword, eliminarUsuario, toggleAdmin,
  agregarFotoCancha, eliminarFotoCancha,
  crearTarifa, actualizarTarifa, eliminarTarifa,
} from '../lib/api'
import { useSocket } from '../hooks/useSocket'
import { usePwaInstall } from '../hooks/usePwaInstall'
import { THEMES, applyTheme } from '../themes'

// ─── Helpers ───────────────────────────────────────────────────────────────
const hoy = new Date().toISOString().split('T')[0]

function formatHora(h) {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h12}:00 ${ampm}`
}

const ESTADO_CONFIG = {
  pendiente_pago:      { label: 'Pendiente',  color: 'bg-yellow-100 text-yellow-800' },
  pendiente_efectivo:  { label: 'Por cobrar', color: 'bg-purple-100 text-purple-800' },
  validando:           { label: 'Validando',  color: 'bg-blue-100 text-blue-800' },
  confirmada:          { label: 'Confirmada', color: 'bg-green-100 text-green-800' },
  rechazada:           { label: 'Rechazada',  color: 'bg-red-100 text-red-800' },
}

// ─── Sonido de notificación ───────────────────────────────────────────────
function playNotificationSound() {
  const audio = new Audio('/sounds/notification.wav')
  audio.play().catch(e => console.log('Audio bloqueado:', e))
}

// ─── Toast global ──────────────────────────────────────────────────────────
function Toast({ notification }) {
  if (!notification) return null
  const bg = notification.type === 'error' ? 'bg-red-500'
    : notification.type === 'info' ? 'bg-blue-500' : 'bg-green-500'
  return (
    <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium ${bg}`}>
      {notification.msg}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// SECCIÓN: RESERVAS
// ══════════════════════════════════════════════════════════════════════════════

const TABS = [
  { id: 'hoy',        label: 'Hoy',           estado: null,                 usaFecha: true,  esRechazadas: false, soloFuturas: true,  esHistorial: false },
  { id: 'confirmadas',label: 'Confirmadas',    estado: 'confirmada',         usaFecha: true,  esRechazadas: false, soloFuturas: true,  esHistorial: false },
  { id: 'todas',      label: 'Todas',          estado: null,                 usaFecha: false, esRechazadas: false, soloFuturas: true,  esHistorial: false },
  { id: 'efectivo',   label: '💵 Por cobrar',  estado: 'pendiente_efectivo', usaFecha: false, esRechazadas: false, soloFuturas: true,  esHistorial: false },
  { id: 'validando',  label: 'Validando',      estado: 'validando',          usaFecha: false, esRechazadas: false, soloFuturas: true,  esHistorial: false },
  { id: 'pendientes', label: 'Pendientes',     estado: 'pendiente_pago',     usaFecha: false, esRechazadas: false, soloFuturas: true,  esHistorial: false },
  { id: 'rechazadas', label: 'Rechazadas',     estado: 'rechazada',          usaFecha: false, esRechazadas: true,  soloFuturas: false, esHistorial: false },
  { id: 'historial',  label: '📋 Historial',   estado: null,                 usaFecha: false, esRechazadas: false, soloFuturas: false, esHistorial: true  },
]

// Tabs visibles en la vista principal (sin rechazadas ni historial)
const TABS_ACTIVOS = TABS.filter(t => !t.esRechazadas && !t.esHistorial)

function ReservaCard({ reserva, onAprobar, onRechazar, onEliminar, loadingId }) {
  const [open, setOpen] = useState(false)
  const [showComprobante, setShowComprobante] = useState(false)
  const [motivoRechazo, setMotivoRechazo] = useState('')
  const [showMotivo, setShowMotivo] = useState(false)

  const estado = ESTADO_CONFIG[reserva.estado]
  const isLoading = loadingId === reserva.id
  const fecha = new Date(reserva.fecha.split('T')[0] + 'T12:00:00')
    .toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
  const canAccion = ['validando', 'pendiente_pago', 'pendiente_efectivo'].includes(reserva.estado)
  const esEfectivo = reserva.estado === 'pendiente_efectivo' || reserva.notas?.includes('Pago en efectivo')
  const slots = Array.isArray(reserva.slots) && reserva.slots.length > 0 ? reserva.slots : null
  const horariosLabel = slots
    ? slots.map(s => `${formatHora(s.hora_inicio)}–${formatHora(s.hora_fin)}`).join(' | ')
    : `${formatHora(reserva.hora_inicio)}–${formatHora(reserva.hora_fin)}`

  return (
    <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
      {/* ── Cabecera siempre visible (colapsable) ── */}
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left p-4 flex items-center gap-3 hover:bg-gray-50 transition-colors"
      >
        {/* Info principal */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-gray-900 truncate">{reserva.cliente_nombre}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${estado?.color}`}>
              {estado?.label}
            </span>
            {esEfectivo && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 bg-amber-100 text-amber-800">
                💵 Efectivo
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            {reserva.cancha?.nombre} · {fecha}
            {slots
              ? ` · ${slots.length} hora${slots.length > 1 ? 's' : ''} (${formatHora(reserva.hora_inicio)}–${formatHora(reserva.hora_fin)})`
              : ` · ${formatHora(reserva.hora_inicio)}–${formatHora(reserva.hora_fin)}`}
          </p>
        </div>
        {/* Monto + chevron */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="font-bold text-green-700 text-sm">
            S/ {Number(reserva.monto).toFixed(2)}
          </span>
          <svg
            className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* ── Detalle expandido ── */}
      {open && (
        <div className="border-t">
          {/* Datos detallados */}
          <div className="p-4 grid grid-cols-2 gap-2 text-sm border-b">
            <div>
              <p className="text-gray-400 text-xs">ID</p>
              <p className="font-mono font-bold">#{reserva.id}</p>
            </div>
            <div>
              <p className="text-gray-400 text-xs">Teléfono</p>
              <p className="font-medium">📱 {reserva.telefono}</p>
            </div>
            <div>
              <p className="text-gray-400 text-xs">Cancha</p>
              <p className="font-medium">{reserva.cancha?.nombre}</p>
            </div>
            <div>
              <p className="text-gray-400 text-xs">Fecha</p>
              <p className="font-medium capitalize">{fecha}</p>
            </div>
            <div className={slots && slots.length > 1 ? 'col-span-2' : ''}>
              <p className="text-gray-400 text-xs">Horario{slots && slots.length > 1 ? 's' : ''}</p>
              {slots && slots.length > 1 ? (
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {slots.map((s, i) => (
                    <span key={i} className="text-xs bg-blue-50 border border-blue-100 rounded px-1.5 py-0.5 font-medium text-blue-800">
                      {formatHora(s.hora_inicio)}–{formatHora(s.hora_fin)} · S/{Number(s.precio).toFixed(0)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="font-medium">{formatHora(reserva.hora_inicio)} – {formatHora(reserva.hora_fin)}</p>
              )}
            </div>
            <div>
              <p className="text-gray-400 text-xs">Total</p>
              <p className="font-bold text-green-700">S/ {Number(reserva.monto).toFixed(2)}</p>
            </div>
          </div>

          {/* Comprobante */}
          {reserva.comprobante_url && (
            <div className="p-4 border-b">
              <button
                onClick={() => setShowComprobante(!showComprobante)}
                className="text-sm text-blue-600 font-medium flex items-center gap-1"
              >
                🖼️ {showComprobante ? 'Ocultar' : 'Ver'} Comprobante
              </button>
              {showComprobante && (
                <img
                  src={reserva.comprobante_url}
                  alt="Comprobante"
                  className="mt-2 rounded-lg border max-h-56 object-contain w-full"
                />
              )}
            </div>
          )}

          {/* Notas */}
          {reserva.notas &&
           reserva.estado === 'rechazada' &&
           !reserva.notas.includes('Pago en efectivo') && (
            <div className="px-4 py-2 text-xs text-red-600 bg-red-50 border-b">
              Motivo: {reserva.notas}
            </div>
          )}

          {/* Acciones */}
          {canAccion && (
            <div className="p-4 border-b">
              {!showMotivo ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => onAprobar(reserva.id)}
                    disabled={isLoading}
                    className="btn-success flex-1 text-sm py-2"
                  >
                    {isLoading ? '...' : reserva.estado === 'pendiente_efectivo' ? '✅ Confirmar pago' : '✔ Aprobar'}
                  </button>
                  <button
                    onClick={() => setShowMotivo(true)}
                    disabled={isLoading}
                    className="btn-danger flex-1 text-sm py-2"
                  >
                    {reserva.estado === 'pendiente_efectivo' ? '❌ No se presentó' : '✘ Rechazar'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={motivoRechazo}
                    onChange={e => setMotivoRechazo(e.target.value)}
                    placeholder="Motivo del rechazo (opcional)"
                    className="input text-sm py-2"
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => { onRechazar(reserva, motivoRechazo); setShowMotivo(false) }}
                      disabled={isLoading}
                      className="btn-danger flex-1 text-sm py-2"
                    >
                      {isLoading ? '...' : 'Confirmar Rechazo'}
                    </button>
                    <button
                      onClick={() => setShowMotivo(false)}
                      className="btn-secondary flex-1 text-sm py-2"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Eliminar (disponible para cualquier estado) */}
          <div className="px-4 py-3 flex justify-end">
            <button
              onClick={() => onEliminar(reserva)}
              className="text-xs px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-500 font-medium transition-colors flex items-center gap-1"
            >
              🗑️ Eliminar reserva
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function SeccionReservas({ showNotification }) {
  const [activeTab, setActiveTab] = useState('hoy')
  const [selectedDate, setSelectedDate] = useState(hoy)
  const [reservas, setReservas] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingId, setLoadingId] = useState(null)
  const [loadingEliminar, setLoadingEliminar] = useState(null)
  // { type: 'eliminar'|'rechazar', reserva, motivo? }
  const [confirmPendiente, setConfirmPendiente] = useState(null)

  const getParams = useCallback(() => {
    const tab = TABS.find(t => t.id === activeTab)
    const params = {}
    if (tab?.estado) params.estado = tab.estado
    if (tab?.usaFecha && selectedDate) params.fecha = selectedDate
    if (tab?.soloFuturas) params.soloFuturas = 'true'
    if (tab?.esHistorial) params.historial = 'true'
    return params
  }, [activeTab, selectedDate])

  const cargar = useCallback(() => {
    setLoading(true)
    getTodasReservas(getParams())
      .then(res => setReservas(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [getParams])

  useEffect(() => { cargar() }, [cargar])

  useSocket({
    admin_reserva_creada: () => cargar(),
    admin_reserva_actualizada:() => cargar(),
    admin_reserva_confirmada: () => cargar(),
    admin_reserva_rechazada:  () => cargar(),
  })

  const handleAprobar = async (id) => {
    setLoadingId(id)
    try {
      await aprobarReserva(id)
      showNotification('✅ Reserva aprobada')
      cargar()
    } catch (err) {
      showNotification(`❌ ${err.response?.data?.message || 'Error al aprobar'}`, 'error')
    } finally { setLoadingId(null) }
  }

  // Abre el modal de confirmación para rechazar
  const handleRechazar = (reserva, motivo) => {
    setConfirmPendiente({ type: 'rechazar', reserva, motivo })
  }

  // Abre el modal de confirmación para eliminar
  const handleEliminar = (reserva) => {
    setConfirmPendiente({ type: 'eliminar', reserva })
  }

  // Ejecuta la acción confirmada
  const handleConfirmar = async () => {
    if (!confirmPendiente) return
    const { type, reserva, motivo } = confirmPendiente
    setConfirmPendiente(null)

    if (type === 'rechazar') {
      setLoadingId(reserva.id)
      try {
        await rechazarReserva(reserva.id, motivo)
        showNotification('🚫 Reserva rechazada')
        cargar()
      } catch {
        showNotification('❌ Error al rechazar', 'error')
      } finally { setLoadingId(null) }
    } else {
      setLoadingEliminar(reserva.id)
      try {
        await eliminarReserva(reserva.id)
        showNotification('🗑️ Reserva eliminada')
        cargar()
      } catch {
        showNotification('❌ Error al eliminar', 'error')
      } finally { setLoadingEliminar(null) }
    }
  }

  const counts = {
    total:     reservas.length,
    validando: reservas.filter(r => r.estado === 'validando').length,
    confirmada:reservas.filter(r => r.estado === 'confirmada').length,
    pendiente: reservas.filter(r => r.estado === 'pendiente_pago').length,
  }

  const tabActual = TABS.find(t => t.id === activeTab)

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: 'Total',      value: counts.total,      bg: 'bg-white' },
          { label: 'Validando',  value: counts.validando,  bg: 'bg-blue-50' },
          { label: 'Confirm.',   value: counts.confirmada, bg: 'bg-green-50' },
          { label: 'Pendientes', value: counts.pendiente,  bg: 'bg-yellow-50' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-xl p-3 text-center shadow-sm border`}>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Selector de fecha (solo cuando el tab lo usa) */}
      {tabActual?.usaFecha && (
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600 font-medium whitespace-nowrap">📅 Fecha:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="input flex-1 py-2 text-sm"
          />
          {activeTab !== 'hoy' && (
            <button
              onClick={() => setSelectedDate(hoy)}
              className="text-xs text-green-600 hover:underline whitespace-nowrap"
            >
              Hoy
            </button>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS_ACTIVOS.map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); if (tab.id === 'hoy') setSelectedDate(hoy) }}
            className={`px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'bg-green-600 text-white'
                : 'bg-white text-gray-600 border hover:border-green-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
        <button
          onClick={() => setActiveTab('rechazadas')}
          className={`px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ml-auto ${
            activeTab === 'rechazadas'
              ? 'bg-red-500 text-white'
              : 'bg-red-50 text-red-500 border border-red-200 hover:bg-red-100'
          }`}
        >
          🗑️ Rechazadas
        </button>
        <button
          onClick={() => setActiveTab('historial')}
          className={`px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
            activeTab === 'historial'
              ? 'bg-slate-600 text-white'
              : 'bg-slate-50 text-slate-500 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          📋 Historial
        </button>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="text-center py-16">
          <div className="text-4xl animate-bounce mb-3">⚽</div>
          <p className="text-gray-500">Cargando reservas...</p>
        </div>
      ) : reservas.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
          <p className="text-4xl mb-3">📭</p>
          <p className="text-gray-500">No hay reservas</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reservas.map(r => (
            <ReservaCard
              key={r.id}
              reserva={r}
              onAprobar={handleAprobar}
              onRechazar={handleRechazar}
              onEliminar={handleEliminar}
              loadingId={loadingId}
            />
          ))}
        </div>
      )}

      {/* Modal confirmación eliminar / rechazar */}
      {confirmPendiente && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-5">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            {confirmPendiente.type === 'eliminar' ? (
              <>
                <p className="text-lg font-bold text-gray-900 mb-2">¿Eliminar reserva?</p>
                <p className="text-sm text-gray-600 mb-1">
                  Esta acción <strong>no se puede deshacer</strong>.
                </p>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-xl p-3 mb-4">
                  <strong>{confirmPendiente.reserva.cliente_nombre}</strong><br />
                  {confirmPendiente.reserva.cancha?.nombre} · {new Date(confirmPendiente.reserva.fecha.split('T')[0] + 'T12:00:00').toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })} · {formatHora(confirmPendiente.reserva.hora_inicio)}
                </p>
              </>
            ) : (
              <>
                <p className="text-lg font-bold text-gray-900 mb-2">¿Rechazar reserva?</p>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-xl p-3 mb-4">
                  <strong>{confirmPendiente.reserva.cliente_nombre}</strong><br />
                  {confirmPendiente.reserva.cancha?.nombre} · {formatHora(confirmPendiente.reserva.hora_inicio)}
                  {confirmPendiente.motivo && <><br /><span className="text-gray-500 text-xs">Motivo: {confirmPendiente.motivo}</span></>}
                </p>
              </>
            )}
            <div className="flex gap-3">
              <button
                onClick={handleConfirmar}
                className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors"
              >
                {confirmPendiente.type === 'eliminar' ? 'Sí, eliminar' : 'Sí, rechazar'}
              </button>
              <button
                onClick={() => setConfirmPendiente(null)}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// SECCIÓN: CANCHAS
// ══════════════════════════════════════════════════════════════════════════════

const CANCHA_EMPTY = {
  nombre: '', descripcion: '', tipo_cesped: '', capacidad: '', deportes: '',
  dimensiones: '', precio_por_hora: '', yape_numero: '', foto_url: '',
  hora_inicio: 6, hora_fin: 23,
}

const HORA_OPTIONS = Array.from({ length: 25 }, (_, i) => i) // 0-24

function SeccionCanchas({ showNotification }) {
  const [canchas, setCanchas] = useState([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editando, setEditando] = useState(null) // null = crear, id = editar
  const [form, setForm] = useState(CANCHA_EMPTY)
  const [tarifas, setTarifas] = useState([])
  const [tarifaForm, setTarifaForm] = useState({ hora_inicio: 6, hora_fin: 18, precio: '', label: '' })
  const [savingTarifa, setSavingTarifa] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fotoFile, setFotoFile] = useState(null)
  const [fotoPreview, setFotoPreview] = useState(null)
  const [uploadingGaleria, setUploadingGaleria] = useState(null)

  const cargar = useCallback(() => {
    setLoading(true)
    getAllCanchasAdmin()
      .then(res => setCanchas(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { cargar() }, [cargar])

  const abrirCrear = () => {
    setEditando(null)
    setForm(CANCHA_EMPTY)
    setTarifas([])
    setTarifaForm({ hora_inicio: 6, hora_fin: 18, precio: '', label: '' })
    setFotoFile(null)
    setFotoPreview(null)
    setFormOpen(true)
  }

  const abrirEditar = (cancha) => {
    setEditando(cancha.id)
    setForm({
      nombre:         cancha.nombre         || '',
      descripcion:    cancha.descripcion    || '',
      tipo_cesped:    cancha.tipo_cesped    || '',
      capacidad:      cancha.capacidad      || '',
      deportes:       cancha.deportes       || '',
      dimensiones:    cancha.dimensiones    || '',
      precio_por_hora:String(cancha.precio_por_hora || ''),
      yape_numero:    cancha.yape_numero    || '',
      foto_url:       cancha.foto_url       || '',
      hora_inicio:    cancha.hora_inicio    ?? 6,
      hora_fin:       cancha.hora_fin       ?? 23,
    })
    setTarifas(cancha.tarifas || [])
    setTarifaForm({ hora_inicio: 6, hora_fin: 18, precio: '', label: '' })
    setFotoFile(null)
    setFotoPreview(cancha.foto_url || null)
    setFormOpen(true)
  }

  const handleToggle = async (cancha) => {
    try {
      await toggleCancha(cancha.id)
      showNotification(cancha.activa ? '⏸ Cancha desactivada' : '▶ Cancha activada')
      cargar()
    } catch {
      showNotification('❌ Error al cambiar estado', 'error')
    }
  }

  const handleFotoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      showNotification('❌ La imagen no puede superar 5 MB', 'error')
      e.target.value = ''
      return
    }
    setFotoFile(file)
    setFotoPreview(URL.createObjectURL(file))
  }

  const handleGuardar = async () => {
    if (!form.nombre || !form.precio_por_hora) {
      showNotification('❌ Nombre y precio son requeridos', 'error')
      return
    }
    if (Number(form.hora_inicio) >= Number(form.hora_fin)) {
      showNotification('❌ La hora de apertura debe ser menor que la de cierre', 'error')
      return
    }
    setSaving(true)
    try {
      const data = {
        ...form,
        precio_por_hora: parseFloat(form.precio_por_hora),
        hora_inicio: Number(form.hora_inicio),
        hora_fin: Number(form.hora_fin),
      }
      let canchaId = editando
      if (editando) {
        await actualizarCancha(editando, data)
      } else {
        const res = await crearCancha(data)
        canchaId = res.data.id
      }
      if (fotoFile && canchaId) {
        const fd = new FormData()
        fd.append('foto', fotoFile)
        await uploadCanchaFoto(canchaId, fd)
      }
      showNotification(editando ? '✅ Cancha actualizada' : '✅ Cancha creada')
      setFormOpen(false)
      setFotoFile(null)
      setFotoPreview(null)
      cargar()
    } catch (err) {
      showNotification(`❌ ${err.response?.data?.message || 'Error al guardar'}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleAgregarTarifa = async (canchaId) => {
    if (!tarifaForm.precio) {
      showNotification('❌ El precio es requerido', 'error')
      return
    }
    if (Number(tarifaForm.hora_inicio) >= Number(tarifaForm.hora_fin)) {
      showNotification('❌ Hora inicio debe ser menor que hora fin', 'error')
      return
    }
    setSavingTarifa(true)
    try {
      const res = await crearTarifa(canchaId, {
        hora_inicio: Number(tarifaForm.hora_inicio),
        hora_fin: Number(tarifaForm.hora_fin),
        precio: parseFloat(tarifaForm.precio),
        label: tarifaForm.label || undefined,
      })
      setTarifas(t => [...t, res.data])
      setTarifaForm({ hora_inicio: 6, hora_fin: 18, precio: '', label: '' })
      showNotification('✅ Tarifa agregada')
    } catch (err) {
      showNotification(`❌ ${err.response?.data?.message || 'Error al guardar tarifa'}`, 'error')
    } finally {
      setSavingTarifa(false)
    }
  }

  const handleEliminarTarifa = async (canchaId, tarifaId) => {
    try {
      await eliminarTarifa(canchaId, tarifaId)
      setTarifas(t => t.filter(x => x.id !== tarifaId))
      showNotification('Tarifa eliminada')
    } catch {
      showNotification('Error al eliminar tarifa', 'error')
    }
  }

  const handleToggleTarifa = async (canchaId, tarifa) => {
    try {
      const res = await actualizarTarifa(canchaId, tarifa.id, { activa: !tarifa.activa })
      setTarifas(t => t.map(x => x.id === tarifa.id ? res.data : x))
    } catch {
      showNotification('Error al cambiar estado', 'error')
    }
  }

  if (loading) return (
    <div className="text-center py-16">
      <div className="text-4xl animate-bounce mb-3">⚽</div>
      <p className="text-gray-500">Cargando canchas...</p>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-gray-900">Canchas ({canchas.length})</h2>
        <button onClick={abrirCrear} className="bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors">
          + Nueva Cancha
        </button>
      </div>

      {/* Modal crear/editar cancha */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setFormOpen(false) }}
        >
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900 text-lg">{editando ? 'Editar Cancha' : 'Nueva Cancha'}</h3>
              <button
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="label">Nombre *</label>
                  <input className="input" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} placeholder="Ej: Cancha Principal" />
                </div>
                <div>
                  <label className="label">Precio/hora (S/) *</label>
                  <input className="input" type="number" step="0.01" min="0" value={form.precio_por_hora} onChange={e => setForm(f => ({ ...f, precio_por_hora: e.target.value }))} placeholder="60.00" />
                </div>
                <div>
                  <label className="label">Número Yape</label>
                  <input className="input" value={form.yape_numero} onChange={e => setForm(f => ({ ...f, yape_numero: e.target.value }))} placeholder="999888777" />
                </div>
                <div>
                  <label className="label">Capacidad</label>
                  <input className="input" value={form.capacidad} onChange={e => setForm(f => ({ ...f, capacidad: e.target.value }))} placeholder="10 jugadores (5 vs 5)" />
                </div>
                <div>
                  <label className="label">Dimensiones</label>
                  <input className="input" value={form.dimensiones} onChange={e => setForm(f => ({ ...f, dimensiones: e.target.value }))} placeholder="25m x 45m" />
                </div>
                <div className="col-span-2">
                  <label className="label">Deportes (separados por coma)</label>
                  <input className="input" value={form.deportes} onChange={e => setForm(f => ({ ...f, deportes: e.target.value }))} placeholder="Fútbol, Voley, Básket" />
                </div>
                <div>
                  <label className="label">Tipo de Césped</label>
                  <input className="input" value={form.tipo_cesped} onChange={e => setForm(f => ({ ...f, tipo_cesped: e.target.value }))} placeholder="Sintético 3ra generación" />
                </div>
                <div className="col-span-2">
                  <label className="label">Descripción</label>
                  <textarea className="input" rows={2} value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} placeholder="Grass sintético de alta calidad..." />
                </div>
                <div>
                  <label className="label">Hora apertura</label>
                  <select className="input" value={form.hora_inicio} onChange={e => setForm(f => ({ ...f, hora_inicio: Number(e.target.value) }))}>
                    {HORA_OPTIONS.slice(0, 24).map(h => (
                      <option key={h} value={h}>{h === 0 ? '12:00 AM' : h < 12 ? `${h}:00 AM` : h === 12 ? '12:00 PM' : `${h - 12}:00 PM`}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Hora cierre</label>
                  <select className="input" value={form.hora_fin} onChange={e => setForm(f => ({ ...f, hora_fin: Number(e.target.value) }))}>
                    {HORA_OPTIONS.slice(1).map(h => (
                      <option key={h} value={h}>{h === 12 ? '12:00 PM' : h < 12 ? `${h}:00 AM` : h === 24 ? '12:00 AM (sig)' : `${h - 12}:00 PM`}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label">Foto de la cancha (opcional, máx. 5 MB)</label>
                  {fotoPreview && (
                    <img src={fotoPreview} alt="Preview" className="w-full h-36 object-cover rounded-xl border mb-2" />
                  )}
                  <input type="file" accept="image/*" className="input text-sm py-1.5" onChange={handleFotoChange} />
                  {fotoFile && <p className="text-xs text-gray-500 mt-1">Archivo: {fotoFile.name}</p>}
                </div>
              </div>

              {/* ── Tarifas horarias ── */}
              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-3">Tarifas por horario</p>
                {tarifas.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {tarifas.map(t => (
                      <div key={t.id} className={`flex items-center gap-2 p-2 rounded-lg border text-sm ${t.activa ? 'bg-gray-50' : 'bg-gray-100 opacity-60'}`}>
                        <div className="flex-1 min-w-0">
                          <span className="font-semibold text-gray-800">
                            {t.hora_inicio}:00 – {t.hora_fin}:00
                          </span>
                          <span className="ml-2 text-green-700 font-bold">S/ {Number(t.precio).toFixed(2)}</span>
                          {t.label && <span className="ml-2 text-xs text-gray-500 bg-gray-200 px-1.5 py-0.5 rounded">{t.label}</span>}
                        </div>
                        {editando && (
                          <button
                            onClick={() => handleToggleTarifa(editando, t)}
                            className={`text-xs px-2 py-1 rounded font-medium ${t.activa ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}
                          >
                            {t.activa ? 'Pausar' : 'Activar'}
                          </button>
                        )}
                        <button
                          onClick={() => editando ? handleEliminarTarifa(editando, t.id) : setTarifas(ts => ts.filter(x => x.id !== t.id))}
                          className="text-xs px-2 py-1 rounded bg-red-100 text-red-700 font-medium"
                        >
                          Eliminar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-medium text-blue-700">+ Agregar tarifa</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label text-xs">Hora inicio</label>
                      <select className="input text-sm py-1.5" value={tarifaForm.hora_inicio} onChange={e => setTarifaForm(f => ({ ...f, hora_inicio: Number(e.target.value) }))}>
                        {HORA_OPTIONS.slice(0, 24).map(h => <option key={h} value={h}>{h}:00</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs">Hora fin</label>
                      <select className="input text-sm py-1.5" value={tarifaForm.hora_fin} onChange={e => setTarifaForm(f => ({ ...f, hora_fin: Number(e.target.value) }))}>
                        {HORA_OPTIONS.slice(1).map(h => <option key={h} value={h}>{h}:00</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label text-xs">Precio (S/)</label>
                      <input className="input text-sm py-1.5" type="number" step="0.01" min="0" value={tarifaForm.precio} onChange={e => setTarifaForm(f => ({ ...f, precio: e.target.value }))} placeholder="40.00" />
                    </div>
                    <div>
                      <label className="label text-xs">Etiqueta</label>
                      <input className="input text-sm py-1.5" value={tarifaForm.label} onChange={e => setTarifaForm(f => ({ ...f, label: e.target.value }))} placeholder="Diurno / Nocturno" />
                    </div>
                  </div>
                  <button
                    onClick={() => editando ? handleAgregarTarifa(editando) : (() => {
                      if (!tarifaForm.precio) return showNotification('❌ Precio requerido', 'error')
                      if (Number(tarifaForm.hora_inicio) >= Number(tarifaForm.hora_fin)) return showNotification('❌ Hora inicio debe ser menor', 'error')
                      setTarifas(ts => [...ts, { id: Date.now(), ...tarifaForm, precio: tarifaForm.precio, activa: true }])
                      setTarifaForm({ hora_inicio: 6, hora_fin: 18, precio: '', label: '' })
                    })()}
                    disabled={savingTarifa}
                    className="w-full text-sm bg-blue-600 hover:bg-blue-700 text-white font-semibold py-1.5 rounded-lg transition-colors"
                  >
                    {savingTarifa ? 'Agregando...' : '+ Agregar tarifa'}
                  </button>
                </div>
              </div>
            </div>
            <div className="flex gap-2 px-5 pb-5">
              <button onClick={handleGuardar} disabled={saving} className="btn-primary py-2 flex-1">
                {saving ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear Cancha'}
              </button>
              <button onClick={() => setFormOpen(false)} className="btn-secondary py-2">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lista de canchas */}
      <div className="space-y-3">
        {canchas.map(cancha => (
          <div key={cancha.id} className={`bg-white rounded-xl border shadow-sm p-4 ${!cancha.activa ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-gray-900">{cancha.nombre}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cancha.activa ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                    {cancha.activa ? 'Activa' : 'Inactiva'}
                  </span>
                </div>
                <p className="text-sm text-green-700 font-semibold mt-0.5">S/ {Number(cancha.precio_por_hora).toFixed(2)}/hr</p>
                <p className="text-xs text-gray-500">🕐 {cancha.hora_inicio ?? 6}:00 – {cancha.hora_fin ?? 23}:00</p>
                {cancha.capacidad && <p className="text-xs text-gray-500">👥 {cancha.capacidad}</p>}
                {cancha.deportes && <p className="text-xs text-gray-500">🏅 {cancha.deportes}</p>}
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                <button
                  onClick={() => abrirEditar(cancha)}
                  className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg font-medium transition-colors"
                >
                  Editar
                </button>
                <button
                  onClick={() => handleToggle(cancha)}
                  className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                    cancha.activa
                      ? 'bg-red-100 hover:bg-red-200 text-red-700'
                      : 'bg-green-100 hover:bg-green-200 text-green-700'
                  }`}
                >
                  {cancha.activa ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            </div>

            {/* Galería de fotos */}
            <div className="mt-3 pt-3 border-t border-gray-100">
              <p className="text-xs text-gray-500 font-medium mb-2">Galería ({(cancha.fotos || []).length}/3)</p>
              <div className="flex gap-2 flex-wrap">
                {(cancha.fotos || []).map((url, idx) => (
                  <div key={idx} className="relative group">
                    <img src={url} alt={`Foto ${idx + 1}`} className="w-20 h-16 object-cover rounded-lg border" />
                    <button
                      onClick={async () => {
                        try {
                          await eliminarFotoCancha(cancha.id, idx)
                          cargar()
                          showNotification('Foto eliminada')
                        } catch { showNotification('Error al eliminar foto', 'error') }
                      }}
                      className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    >
                      ×
                    </button>
                  </div>
                ))}
                {(cancha.fotos || []).length < 3 && (
                  <label className="w-20 h-16 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-green-400 hover:bg-green-50 transition-colors">
                    <span className="text-xl text-gray-400">+</span>
                    <span className="text-[10px] text-gray-400">Foto</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingGaleria === cancha.id}
                      onChange={async (e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        setUploadingGaleria(cancha.id)
                        try {
                          const fd = new FormData()
                          fd.append('foto', f)
                          await agregarFotoCancha(cancha.id, fd)
                          cargar()
                          showNotification('Foto agregada')
                        } catch (err) {
                          showNotification(err.response?.data?.message || 'Error al subir foto', 'error')
                        } finally { setUploadingGaleria(null) }
                      }}
                    />
                  </label>
                )}
                {uploadingGaleria === cancha.id && (
                  <div className="w-20 h-16 border rounded-lg flex items-center justify-center bg-gray-50">
                    <span className="text-xs text-gray-400">...</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// SECCIÓN: CONFIGURACIÓN
// ══════════════════════════════════════════════════════════════════════════════

function SeccionConfig({ showNotification }) {
  const [config, setConfig] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    negocio_nombre: '', negocio_ubicacion: '', yape_numero: '', yape_nombre: '', negocio_logo: '',
    precio_diurno: '', precio_nocturno: '', hora_cambio_precio: '', minutos_anticipacion: '30',
  })
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [savingPass, setSavingPass] = useState(false)
  const [logoFile, setLogoFile] = useState(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [tema, setTema] = useState('verde')
  const [savingTema, setSavingTema] = useState(false)

  useEffect(() => {
    getAdminConfig()
      .then(res => {
        const map = {}
        res.data.forEach(e => { map[e.clave] = e.valor })
        setConfig(map)
        setForm({
          negocio_nombre:       map.negocio_nombre       || '',
          negocio_ubicacion:    map.negocio_ubicacion    || '',
          yape_numero:          map.yape_numero          || '',
          yape_nombre:          map.yape_nombre          || '',
          negocio_logo:         map.negocio_logo         || '',
          precio_diurno:        map.precio_diurno        || '',
          precio_nocturno:      map.precio_nocturno      || '',
          hora_cambio_precio:   map.hora_cambio_precio   || '18',
          minutos_anticipacion: map.minutos_anticipacion || '30',
        })
        setTema(map.tema_activo || 'verde')
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleSelectTema = async (temaId) => {
    setTema(temaId)
    applyTheme(temaId) // preview instantáneo
    setSavingTema(true)
    try {
      await updateConfig('tema_activo', temaId)
      showNotification('🎨 Tema aplicado correctamente')
    } catch {
      showNotification('❌ Error al guardar el tema', 'error')
    } finally {
      setSavingTema(false)
    }
  }

  const handleGuardarNegocio = async () => {
    setSaving(true)
    try {
      const updates = [
        updateConfig('negocio_nombre',    form.negocio_nombre),
        updateConfig('negocio_ubicacion', form.negocio_ubicacion),
        updateConfig('yape_numero',       form.yape_numero),
        updateConfig('yape_nombre',       form.yape_nombre),
      ]
      if (form.precio_diurno)        updates.push(updateConfig('precio_diurno',        form.precio_diurno))
      if (form.precio_nocturno)      updates.push(updateConfig('precio_nocturno',      form.precio_nocturno))
      if (form.hora_cambio_precio)   updates.push(updateConfig('hora_cambio_precio',   form.hora_cambio_precio))
      if (form.minutos_anticipacion) updates.push(updateConfig('minutos_anticipacion', form.minutos_anticipacion))
      await Promise.all(updates)
      showNotification('✅ Configuración guardada')
    } catch {
      showNotification('❌ Error al guardar configuración', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleLogoUpload = async () => {
    if (!logoFile) return
    setUploadingLogo(true)
    try {
      const fd = new FormData()
      fd.append('logo', logoFile)
      const res = await uploadLogo(fd)
      setForm(f => ({ ...f, negocio_logo: res.data.url }))
      localStorage.setItem('negocio_logo', res.data.url)
      setLogoFile(null)
      showNotification('✅ Logo subido correctamente')
    } catch {
      showNotification('❌ Error al subir el logo', 'error')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleCambiarPassword = async (e) => {
    e.preventDefault()
    setSavingPass(true)
    try {
      await changeAdminPassword(passForm)
      showNotification('✅ Contraseña cambiada correctamente')
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (err) {
      const msg = err.response?.data?.message || 'Error al cambiar contraseña'
      showNotification(`❌ ${msg}`, 'error')
    } finally {
      setSavingPass(false)
    }
  }

  if (loading) return (
    <div className="text-center py-16">
      <div className="text-4xl animate-bounce mb-3">⚙️</div>
      <p className="text-gray-500">Cargando configuración...</p>
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Datos del negocio */}
      <div className="bg-white rounded-xl border shadow-sm p-5 space-y-4">
        <h3 className="font-bold text-gray-900 flex items-center gap-2">
          <span>🏢</span> Datos del Negocio
        </h3>
        <div className="space-y-3">
          <div>
            <label className="label">Nombre del negocio</label>
            <input className="input" value={form.negocio_nombre} onChange={e => setForm(f => ({ ...f, negocio_nombre: e.target.value }))} placeholder="Canchas Sintéticas Rodosys" />
          </div>
          <div>
            <label className="label">📍 Ubicación</label>
            <input className="input" value={form.negocio_ubicacion} onChange={e => setForm(f => ({ ...f, negocio_ubicacion: e.target.value }))} placeholder="CP. Ivochote-Echarate" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Número Yape</label>
              <input className="input" value={form.yape_numero} onChange={e => setForm(f => ({ ...f, yape_numero: e.target.value }))} placeholder="999888777" />
            </div>
            <div>
              <label className="label">Titular Yape</label>
              <input className="input" value={form.yape_nombre} onChange={e => setForm(f => ({ ...f, yape_nombre: e.target.value }))} placeholder="Nombre del dueño" />
            </div>
          </div>

          {/* Precios por horario */}
          <div className="pt-2 border-t border-gray-100">
            <p className="text-sm font-semibold text-gray-700 mb-3">💰 Precios por horario</p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">S/ Diurno (por hora)</label>
                <input className="input" type="number" step="0.50" min="0" value={form.precio_diurno} onChange={e => setForm(f => ({ ...f, precio_diurno: e.target.value }))} placeholder="40.00" />
                <p className="text-xs text-gray-400 mt-1">Antes de las 6pm</p>
              </div>
              <div>
                <label className="label">S/ Nocturno (por hora)</label>
                <input className="input" type="number" step="0.50" min="0" value={form.precio_nocturno} onChange={e => setForm(f => ({ ...f, precio_nocturno: e.target.value }))} placeholder="50.00" />
                <p className="text-xs text-gray-400 mt-1">Desde las 6pm</p>
              </div>
              <div>
                <label className="label">Hora de cambio</label>
                <input className="input" type="number" min="0" max="23" value={form.hora_cambio_precio} onChange={e => setForm(f => ({ ...f, hora_cambio_precio: e.target.value }))} placeholder="18" />
                <p className="text-xs text-gray-400 mt-1">En formato 24h</p>
              </div>
            </div>
          </div>

          {/* Reservas */}
          <div className="pt-2 border-t border-gray-100">
            <p className="text-sm font-semibold text-gray-700 mb-3">⏱️ Reservas</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Minutos de anticipación</label>
                <input className="input" type="number" min="0" max="120" value={form.minutos_anticipacion} onChange={e => setForm(f => ({ ...f, minutos_anticipacion: e.target.value }))} placeholder="30" />
                <p className="text-xs text-gray-400 mt-1">Mín. para reservar hoy (default 30)</p>
              </div>
            </div>
          </div>

          <div>
            <label className="label">Logo del negocio</label>
            {form.negocio_logo ? (
              <div className="flex items-center gap-3 mb-2">
                <img src={form.negocio_logo} alt="Logo actual" className="h-16 w-16 rounded-xl border object-contain bg-gray-50 p-1" />
                <div>
                  <p className="text-xs text-gray-500 font-medium">Logo actual</p>
                  <p className="text-xs text-green-600">Aparece en el header del cliente y admin</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 mb-2 p-3 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                <span className="text-3xl">📷</span>
                <p className="text-xs text-gray-400">No hay logo configurado</p>
              </div>
            )}
            <div className="flex gap-2 items-center">
              <input
                type="file"
                accept="image/*"
                className="input text-sm py-1.5 flex-1"
                onChange={e => setLogoFile(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={handleLogoUpload}
                disabled={!logoFile || uploadingLogo}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors whitespace-nowrap"
              >
                {uploadingLogo ? 'Subiendo...' : 'Subir'}
              </button>
            </div>
            {logoFile && <p className="text-xs text-gray-500 mt-1">Archivo: {logoFile.name}</p>}
          </div>

          {/* Descarga de QR */}
          <div className="pt-3 border-t border-gray-100">
            <p className="text-sm font-semibold text-gray-700 mb-2">📲 QR del sitio</p>
            <div className="flex items-center gap-3">
              <img
                src="https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=https://canchas.rodosys.com/"
                alt="QR canchas.rodosys.com"
                className="w-24 h-24 rounded-xl border bg-white p-1"
              />
              <div>
                <p className="text-xs text-gray-500 mb-2">canchas.rodosys.com</p>
                <a
                  href="https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=https://canchas.rodosys.com/"
                  download="qr-canchas.png"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs bg-gray-800 hover:bg-gray-700 text-white font-semibold px-3 py-2 rounded-lg transition-colors"
                >
                  ⬇️ Descargar QR
                </a>
              </div>
            </div>
          </div>
        </div>
        <button onClick={handleGuardarNegocio} disabled={saving} className="btn-primary py-2.5">
          {saving ? 'Guardando...' : '💾 Guardar Configuración'}
        </button>
      </div>

      {/* Tema Visual */}
      <div className="bg-white rounded-xl border shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-gray-900 flex items-center gap-2">
            <span>🎨</span> Tema Visual
          </h3>
          {savingTema && (
            <span className="text-xs text-gray-400 animate-pulse">Guardando...</span>
          )}
        </div>
        {['Deportivo', 'Elegante'].map(tipo => (
          <div key={tipo}>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">{tipo}</p>
            <div className="grid grid-cols-3 gap-2">
              {THEMES.filter(t => t.tipo === tipo).map(t => {
                const active = tema === t.id
                return (
                  <button
                    key={t.id}
                    onClick={() => handleSelectTema(t.id)}
                    className={`relative flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all duration-200 ${
                      active
                        ? 'shadow-lg scale-105'
                        : 'border-gray-100 hover:border-gray-300 hover:shadow-sm'
                    }`}
                    style={active ? { borderColor: t.color, backgroundColor: t.color + '0d' } : {}}
                  >
                    {active && (
                      <span
                        className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                        style={{ backgroundColor: t.color }}
                      >✓</span>
                    )}
                    {/* Swatch */}
                    <div
                      className="w-10 h-10 rounded-xl shadow-inner"
                      style={{ background: `linear-gradient(135deg, ${t.colorFrom}, ${t.color})` }}
                    />
                    <span className="text-xs font-semibold text-gray-700 text-center leading-tight">
                      {t.emoji} {t.nombre}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Seguridad */}
      <div className="bg-white rounded-xl border shadow-sm p-5">
        <h3 className="font-bold text-gray-900 flex items-center gap-2 mb-4">
          <span>🔐</span> Seguridad
        </h3>
        <form onSubmit={handleCambiarPassword} className="space-y-3">
          <div>
            <label className="label">Contraseña actual</label>
            <input
              type="password"
              className="input"
              value={passForm.currentPassword}
              onChange={e => setPassForm(f => ({ ...f, currentPassword: e.target.value }))}
              placeholder="••••••••"
              required
            />
          </div>
          <div>
            <label className="label">Nueva contraseña</label>
            <input
              type="password"
              className="input"
              value={passForm.newPassword}
              onChange={e => setPassForm(f => ({ ...f, newPassword: e.target.value }))}
              placeholder="Mínimo 6 caracteres"
              minLength={6}
              required
            />
          </div>
          <div>
            <label className="label">Confirmar nueva contraseña</label>
            <input
              type="password"
              className="input"
              value={passForm.confirmPassword}
              onChange={e => setPassForm(f => ({ ...f, confirmPassword: e.target.value }))}
              placeholder="Repite la nueva contraseña"
              required
            />
          </div>
          <button
            type="submit"
            disabled={savingPass || !passForm.currentPassword || !passForm.newPassword}
            className="btn-primary py-2.5"
          >
            {savingPass ? 'Cambiando...' : '🔒 Cambiar Contraseña'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// SECCIÓN: DISPONIBILIDAD (MATRIZ)
// ══════════════════════════════════════════════════════════════════════════════

const HORAS_MATRIZ = Array.from({ length: 17 }, (_, i) => i + 6) // 6:00..22:00 (fin 23:00)

function celColor(estado) {
  if (estado === null)                  return 'cel-libre'
  if (estado === 'confirmada')          return 'cel-confirmada'
  if (estado === 'validando')           return 'cel-validando'
  if (estado === 'pendiente_pago')      return 'cel-pendiente'
  if (estado === 'pendiente_efectivo')  return 'cel-efectivo'
  return 'cel-fuera-rango' // fuera_rango u otros estados desconocidos
}

function horaLabel(h) {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h12}${ampm}`
}

function SeccionDisponibilidad({ showNotification }) {
  const [fecha, setFecha] = useState(hoy)
  const [matriz, setMatriz] = useState(null)
  const [loading, setLoading] = useState(false)
  const [blocking, setBlocking] = useState(null) // { canchaId, canchaName, hora }
  const [confirmOpen, setConfirmOpen] = useState(false)

  const cargar = useCallback((f) => {
    setLoading(true)
    getMatrizDisponibilidad(f || fecha)
      .then(res => setMatriz(res.data))
      .catch(() => showNotification('❌ Error al cargar disponibilidad', 'error'))
      .finally(() => setLoading(false))
  }, [fecha])

  useEffect(() => { cargar(fecha) }, [fecha])

  const handleCelClick = (cancha, hora) => {
    const slot = cancha.slots.find(s => s.hora_inicio === hora)
    if (!slot?.disponible) return
    setBlocking({ canchaId: cancha.id, canchaName: cancha.nombre, hora })
    setConfirmOpen(true)
  }

  const handleBloquear = async () => {
    if (!blocking) return
    setConfirmOpen(false)
    try {
      await bloquearSlot(blocking.canchaId, { fecha, hora_inicio: blocking.hora })
      showNotification(`🔒 Slot ${horaLabel(blocking.hora)} bloqueado`)
      cargar(fecha)
    } catch (err) {
      showNotification(`❌ ${err.response?.data?.message || 'Error al bloquear'}`, 'error')
    } finally {
      setBlocking(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Confirm dialog */}
      {confirmOpen && blocking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <p className="text-lg font-bold text-gray-900 mb-1">¿Bloquear slot?</p>
            <p className="text-sm text-gray-600 mb-4">
              <span className="font-medium">{blocking.canchaName}</span> ·{' '}
              {horaLabel(blocking.hora)} – {horaLabel(blocking.hora + 1)} · {fecha}
            </p>
            <div className="flex gap-3">
              <button onClick={handleBloquear} className="btn-danger flex-1 py-2">
                🔒 Bloquear
              </button>
              <button onClick={() => { setConfirmOpen(false); setBlocking(null) }} className="btn-secondary flex-1 py-2">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selector de fecha */}
      <div className="flex items-center gap-2">
        <label className="text-sm text-gray-600 font-medium whitespace-nowrap">📅 Fecha:</label>
        <input
          type="date"
          value={fecha}
          onChange={e => setFecha(e.target.value)}
          className="input flex-1 py-2 text-sm"
        />
        <button onClick={() => setFecha(hoy)} className="text-xs text-green-600 hover:underline whitespace-nowrap">
          Hoy
        </button>
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap gap-3 text-xs">
        {[
          { cls: 'cel-libre',       label: '🟢 Disponible'       },
          { cls: 'cel-confirmada',  label: '🔴 Confirmada'        },
          { cls: 'cel-validando',   label: '🟠 Validando'         },
          { cls: 'cel-pendiente',   label: '🟡 Pendiente de pago' },
          { cls: 'cel-efectivo',    label: '💵 Por cobrar'        },
          { cls: 'cel-fuera-rango', label: '⬜ Fuera de horario'  },
        ].map(({ cls, label }) => (
          <span key={cls} className="flex items-center gap-1.5">
            <span className={`w-4 h-4 rounded inline-block leyenda-${cls}`}></span>
            {label}
          </span>
        ))}
        <span className="text-gray-400 text-[11px] ml-auto">Toca libre para bloquear</span>
      </div>

      {loading ? (
        <div className="text-center py-16">
          <div className="text-4xl animate-bounce mb-3">📅</div>
          <p className="text-gray-500">Cargando matriz...</p>
        </div>
      ) : !matriz ? null : (
        <>
          {/* Resumen totales */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-green-700">{matriz.total_libres}</p>
              <p className="text-xs text-green-600">Libres</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-red-600">{matriz.total_ocupadas}</p>
              <p className="text-xs text-red-500">Ocupadas</p>
            </div>
          </div>

          {/* Matriz scrollable */}
          <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="border-collapse w-full text-xs">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="px-3 py-2 text-left text-gray-500 font-semibold sticky left-0 bg-gray-50 z-10 min-w-[90px]">
                      Cancha
                    </th>
                    {HORAS_MATRIZ.map(h => (
                      <th key={h} className="px-1 py-2 text-center text-gray-500 font-medium min-w-[42px]">
                        {horaLabel(h)}
                      </th>
                    ))}
                    <th className="px-2 py-2 text-center text-gray-500 font-medium whitespace-nowrap min-w-[60px]">
                      Libre
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {matriz.canchas.map((cancha, ri) => (
                    <tr key={cancha.id} className={ri % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                      <td className={`px-3 py-1.5 font-semibold text-gray-800 sticky left-0 z-10 border-r text-[11px] ${ri % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        {cancha.nombre}
                      </td>
                      {cancha.slots.map(slot => {
                        const cls = celColor(slot.estado)
                        const isLibre = slot.disponible
                        const esFuera = slot.estado === 'fuera_rango'
                        return (
                          <td
                            key={slot.hora_inicio}
                            onClick={() => isLibre && handleCelClick(cancha, slot.hora_inicio)}
                            className={`cel ${cls} text-center align-middle`}
                            title={
                              esFuera ? 'Fuera de horario'
                              : isLibre ? `Bloquear ${horaLabel(slot.hora_inicio)}`
                              : slot.estado || ''
                            }
                          >
                            {esFuera ? '—' : isLibre ? '✓' : slot.estado === 'validando' ? '~' : slot.estado === 'pendiente_pago' ? '?' : slot.estado === 'pendiente_efectivo' ? '$' : '✗'}
                          </td>
                        )
                      })}
                      <td className="px-2 py-1.5 text-center">
                        <span className="text-green-700 font-bold">{cancha.libres}</span>
                        <span className="text-gray-300">/</span>
                        <span className="text-gray-500">{cancha.slots.length}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <style>{`
        .cel { width: 42px; height: 34px; cursor: default; font-size: 12px; font-weight: 600; border: 1px solid #f3f4f6; }
        .cel-libre         { background: #dcfce7; color: #16a34a; cursor: pointer; }
        .cel-libre:hover   { background: #86efac; }
        .cel-confirmada    { background: #fee2e2; color: #dc2626; }
        .cel-validando     { background: #ffedd5; color: #ea580c; }
        .cel-pendiente     { background: #fef9c3; color: #ca8a04; }
        .cel-efectivo      { background: #f3e8ff; color: #7c3aed; }
        .cel-fuera-rango   { background: #f3f4f6; color: #d1d5db; cursor: not-allowed; }
        .leyenda-cel-libre        { background: #dcfce7; border: 1px solid #86efac; }
        .leyenda-cel-confirmada   { background: #fee2e2; border: 1px solid #fca5a5; }
        .leyenda-cel-validando    { background: #ffedd5; border: 1px solid #fdba74; }
        .leyenda-cel-pendiente    { background: #fef9c3; border: 1px solid #fde047; }
        .leyenda-cel-efectivo     { background: #f3e8ff; border: 1px solid #c4b5fd; }
        .leyenda-cel-fuera-rango  { background: #f3f4f6; border: 1px solid #e5e7eb; }
      `}</style>
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// SECCIÓN: USUARIOS
// ══════════════════════════════════════════════════════════════════════════════

function SeccionUsuarios({ showNotification }) {
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingPass, setLoadingPass] = useState(null)
  const [passwords, setPasswords] = useState({})
  const [confirmDelete, setConfirmDelete] = useState(null)

  const cargar = useCallback(() => {
    setLoading(true)
    getUsuarios()
      .then(res => setUsuarios(res.data))
      .catch(() => showNotification('Error al cargar usuarios', 'error'))
      .finally(() => setLoading(false))
  }, [showNotification])

  useEffect(() => { cargar() }, [cargar])

  const verPassword = async (id) => {
    setLoadingPass(id)
    try {
      const res = await getUsuarioPassword(id)
      setPasswords(prev => ({ ...prev, [id]: res.data.password_texto || '(no disponible)' }))
    } catch {
      showNotification('Error al obtener contraseña', 'error')
    } finally {
      setLoadingPass(null)
    }
  }

  const handleEliminar = async (id) => {
    try {
      await eliminarUsuario(id)
      showNotification('Usuario eliminado')
      setConfirmDelete(null)
      cargar()
    } catch {
      showNotification('Error al eliminar usuario', 'error')
    }
  }

  const handleToggleAdmin = async (id, esAdmin) => {
    try {
      await toggleAdmin(id)
      showNotification(esAdmin ? '✅ Admin removido' : '⭐ Promovido a admin')
      cargar()
    } catch (err) {
      showNotification(`❌ ${err.response?.data?.message || 'Error'}`, 'error')
    }
  }

  if (loading) return <div className="text-center py-16 text-gray-400">Cargando usuarios...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-900">Usuarios registrados ({usuarios.length})</h2>
      </div>

      {usuarios.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center text-gray-400">
          <p className="text-3xl mb-2">👤</p>
          <p>No hay usuarios registrados</p>
        </div>
      ) : (
        <div className="space-y-3">
          {usuarios.map(u => (
            <div key={u.id} className="bg-white rounded-2xl p-4 shadow-sm border">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center text-lg font-bold text-green-700 shrink-0">
                    {u.nombre?.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-gray-900 truncate">{u.nombre}</p>
                      {u.isAdmin && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-semibold shrink-0">
                          ⭐ Admin
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500">{u.celular}</p>
                    <p className="text-xs text-gray-400">
                      {new Date(u.createdAt).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-bold text-amber-600">⭐ {u.puntos}</span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => passwords[u.id] ? setPasswords(p => { const n = {...p}; delete n[u.id]; return n }) : verPassword(u.id)}
                  disabled={loadingPass === u.id}
                  className="text-xs px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium transition-colors"
                >
                  {loadingPass === u.id ? '...' : passwords[u.id] ? `🔑 ${passwords[u.id]}` : '🔑 Ver contraseña'}
                </button>
                <button
                  onClick={() => handleToggleAdmin(u.id, u.isAdmin)}
                  className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                    u.isAdmin
                      ? 'bg-purple-100 text-purple-700 hover:bg-purple-200'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {u.isAdmin ? '⭐ Quitar admin' : 'Hacer admin'}
                </button>
                <button
                  onClick={() => setConfirmDelete(u)}
                  className="text-xs px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-medium transition-colors"
                >
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal confirmación eliminar */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <p className="font-bold text-gray-900 mb-2">¿Eliminar usuario?</p>
            <p className="text-sm text-gray-600 mb-4">
              Se eliminará a <strong>{confirmDelete.nombre}</strong> permanentemente.
              Sus reservas anteriores no serán afectadas.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-600 text-sm font-medium">
                Cancelar
              </button>
              <button onClick={() => handleEliminar(confirmDelete.id)} className="flex-1 py-2 rounded-xl bg-red-500 text-white text-sm font-semibold">
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// PANEL PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════

const NAV_TABS = [
  { id: 'reservas',       label: '📋 Reservas'       },
  { id: 'disponibilidad', label: '🟢 Disponibilidad' },
  { id: 'canchas',        label: '⚽ Canchas'         },
  { id: 'usuarios',       label: '👤 Usuarios'        },
  { id: 'config',         label: '⚙️ Config'          },
]

export default function AdminPanel() {
  const navigate = useNavigate()
  const [seccion, setSeccion] = useState('reservas')
  const [notification, setNotification] = useState(null)
  const { canInstall, install, isIOS } = usePwaInstall()
  const [showIosHint, setShowIosHint] = useState(false)
  const notifiedRef = useRef(null)
  const soundEnabledRef = useRef(localStorage.getItem('admin_sound') === '1')
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('admin_sound') === '1')

  const handleEnableSound = () => {
    if (soundEnabledRef.current) {
      soundEnabledRef.current = false
      setSoundEnabled(false)
      localStorage.removeItem('admin_sound')
    } else {
      playNotificationSound()
      soundEnabledRef.current = true
      setSoundEnabled(true)
      localStorage.setItem('admin_sound', '1')
    }
  }

  const showNotification = useCallback((msg, type = 'success') => {
    setNotification({ msg, type })
    setTimeout(() => setNotification(null), 3500)
  }, [])

  // Polling cada 15 segundos para detectar nuevas reservas (sonido + toast)
  useEffect(() => {
    const poll = async () => {
      console.log('[POLL] revisando reservas...')
      try {
        const { data } = await getTodasReservas({ estado: 'pendiente_pago' })
        const { data: dataEfectivo } = await getTodasReservas({ estado: 'pendiente_efectivo' })
        const allData = [...data, ...dataEfectivo]
        if (notifiedRef.current === null) {
          notifiedRef.current = new Set(allData.map(r => r.id))
          return
        }
        const nuevas = allData.filter(r => !notifiedRef.current.has(r.id))
        if (nuevas.length > 0) {
          if (soundEnabledRef.current) playNotificationSound()
          const nombres = nuevas.map(r => r.cliente_nombre).join(', ')
          showNotification(`🏟️ Nueva reserva de ${nombres}`, 'info')
        }
        notifiedRef.current = new Set(allData.map(r => r.id))
      } catch {}
    }
    poll()
    const id = setInterval(poll, 15000)
    return () => clearInterval(id)
  }, [showNotification])

  const handleLogout = () => {
    localStorage.removeItem('admin_token')
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <Toast notification={notification} />

      {/* iOS install hint */}
      {showIosHint && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={() => setShowIosHint(false)}>
          <div className="bg-white rounded-t-2xl p-6 pb-8 w-full max-w-lg shadow-2xl" onClick={e => e.stopPropagation()}>
            <p className="font-bold text-gray-900 text-center mb-3">Instalar app</p>
            <p className="text-sm text-gray-600 text-center leading-relaxed">
              Pulsa el botón <strong>Compartir</strong> (⬆) de Safari y luego <strong>"Añadir a pantalla de inicio"</strong>
            </p>
            <button onClick={() => setShowIosHint(false)} className="mt-5 w-full py-3 bg-green-600 text-white rounded-xl font-semibold">Entendido</button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-gray-900 text-white px-4 py-4 shadow-lg sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            {localStorage.getItem('negocio_logo') ? (
              <img
                src={localStorage.getItem('negocio_logo')}
                alt="Logo"
                className="h-9 w-9 rounded-lg object-contain bg-white/10 p-0.5"
              />
            ) : (
              <span className="text-2xl">⚽</span>
            )}
            <div>
              <h1 className="font-bold text-lg">Panel Admin</h1>
              <p className="text-gray-400 text-xs flex items-center gap-1">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse inline-block"></span>
                En vivo
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleEnableSound}
              title="Activar notificaciones de sonido"
              className={`text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                soundEnabled
                  ? 'bg-green-500 text-white'
                  : 'bg-white/20 hover:bg-white/30 text-white'
              }`}
            >
              {soundEnabled ? '🔔 Activo' : '🔔 Sonido'}
            </button>
            {canInstall && (
              <button
                onClick={isIOS ? () => setShowIosHint(true) : install}
                className="text-xs bg-white/10 hover:bg-white/20 text-white px-2.5 py-1.5 rounded-lg font-medium transition-colors"
              >
                📲 Instalar
              </button>
            )}
            <button onClick={handleLogout} className="text-gray-400 hover:text-white text-sm">
              Salir →
            </button>
          </div>
        </div>
      </header>

      {/* Nav secciones */}
      <div className="bg-white border-b sticky top-[72px] z-30">
        <div className="max-w-4xl mx-auto px-4 flex gap-1 overflow-x-auto"
             style={{ scrollbarWidth: 'none' }}>
          {NAV_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setSeccion(tab.id)}
              className={`shrink-0 px-4 py-3 min-h-[44px] text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                seccion === tab.id
                  ? 'border-green-600 text-green-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contenido */}
      <div className="max-w-4xl mx-auto px-4 py-5">
        {seccion === 'reservas'       && <SeccionReservas       showNotification={showNotification} />}
        {seccion === 'disponibilidad' && <SeccionDisponibilidad showNotification={showNotification} />}
        {seccion === 'canchas'        && <SeccionCanchas        showNotification={showNotification} />}
        {seccion === 'usuarios'       && <SeccionUsuarios       showNotification={showNotification} />}
        {seccion === 'config'         && <SeccionConfig         showNotification={showNotification} />}
      </div>
    </div>
  )
}
