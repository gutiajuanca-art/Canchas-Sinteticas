import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getTodasReservas, aprobarReserva, rechazarReserva,
  getAllCanchasAdmin, crearCancha, actualizarCancha, toggleCancha,
  getAdminConfig, updateConfig, changeAdminPassword, uploadLogo,
  uploadCanchaFoto,
} from '../lib/api'
import { useSocket } from '../hooks/useSocket'
import { THEMES, applyTheme } from '../themes'

// ─── Helpers ───────────────────────────────────────────────────────────────
const hoy = new Date().toISOString().split('T')[0]

function formatHora(h) {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
  return `${h12}:00 ${ampm}`
}

const ESTADO_CONFIG = {
  pendiente_pago: { label: 'Pendiente',  color: 'bg-yellow-100 text-yellow-800' },
  validando:      { label: 'Validando',  color: 'bg-blue-100 text-blue-800' },
  confirmada:     { label: 'Confirmada', color: 'bg-green-100 text-green-800' },
  rechazada:      { label: 'Rechazada',  color: 'bg-red-100 text-red-800' },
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
  { id: 'hoy',        label: 'Hoy',         estado: null,             usaFecha: true  },
  { id: 'confirmadas',label: 'Confirmadas',  estado: 'confirmada',     usaFecha: true  },
  { id: 'todas',      label: 'Todas',        estado: null,             usaFecha: false },
  { id: 'validando',  label: 'Validando',    estado: 'validando',      usaFecha: false },
  { id: 'pendientes', label: 'Pendientes',   estado: 'pendiente_pago', usaFecha: false },
  { id: 'rechazadas', label: 'Rechazadas',   estado: 'rechazada',      usaFecha: false },
]

function ReservaCard({ reserva, onAprobar, onRechazar, loadingId }) {
  const [open, setOpen] = useState(false)
  const [showComprobante, setShowComprobante] = useState(false)
  const [motivoRechazo, setMotivoRechazo] = useState('')
  const [showMotivo, setShowMotivo] = useState(false)

  const estado = ESTADO_CONFIG[reserva.estado]
  const isLoading = loadingId === reserva.id
  const fecha = new Date(reserva.fecha + (reserva.fecha.includes('T') ? '' : 'T12:00:00'))
    .toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
  const canAccion = ['validando', 'pendiente_pago'].includes(reserva.estado)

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
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            {reserva.cancha?.nombre} · {fecha} · {formatHora(reserva.hora_inicio)}–{formatHora(reserva.hora_fin)}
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
            <div>
              <p className="text-gray-400 text-xs">Horario</p>
              <p className="font-medium">{formatHora(reserva.hora_inicio)} – {formatHora(reserva.hora_fin)}</p>
            </div>
            <div>
              <p className="text-gray-400 text-xs">Monto</p>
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
          {reserva.notas && reserva.estado === 'rechazada' && (
            <div className="px-4 py-2 text-xs text-red-600 bg-red-50 border-b">
              Motivo: {reserva.notas}
            </div>
          )}

          {/* Acciones */}
          {canAccion && (
            <div className="p-4">
              {!showMotivo ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => onAprobar(reserva.id)}
                    disabled={isLoading}
                    className="btn-success flex-1 text-sm py-2"
                  >
                    {isLoading ? '...' : '✔ Aprobar'}
                  </button>
                  <button
                    onClick={() => setShowMotivo(true)}
                    disabled={isLoading}
                    className="btn-danger flex-1 text-sm py-2"
                  >
                    ✘ Rechazar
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
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => onRechazar(reserva.id, motivoRechazo)}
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

  const getParams = useCallback(() => {
    const tab = TABS.find(t => t.id === activeTab)
    const params = {}
    if (tab?.estado) params.estado = tab.estado
    if (tab?.usaFecha && selectedDate) params.fecha = selectedDate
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
    admin_reserva_creada:     () => { showNotification('🔔 Nueva reserva recibida', 'info'); cargar() },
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

  const handleRechazar = async (id, motivo) => {
    setLoadingId(id)
    try {
      await rechazarReserva(id, motivo)
      showNotification('🚫 Reserva rechazada')
      cargar()
    } catch {
      showNotification('❌ Error al rechazar', 'error')
    } finally { setLoadingId(null) }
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
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id)
              if (tab.id === 'hoy') setSelectedDate(hoy)
            }}
            className={`px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'bg-green-600 text-white'
                : 'bg-white text-gray-600 border hover:border-green-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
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
              loadingId={loadingId}
            />
          ))}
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
}

function SeccionCanchas({ showNotification }) {
  const [canchas, setCanchas] = useState([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editando, setEditando] = useState(null) // null = crear, id = editar
  const [form, setForm] = useState(CANCHA_EMPTY)
  const [saving, setSaving] = useState(false)
  const [fotoFile, setFotoFile] = useState(null)
  const [fotoPreview, setFotoPreview] = useState(null)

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
    })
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
    setSaving(true)
    try {
      const data = {
        ...form,
        precio_por_hora: parseFloat(form.precio_por_hora),
      }
      let canchaId = editando
      if (editando) {
        await actualizarCancha(editando, data)
      } else {
        const res = await crearCancha(data)
        canchaId = res.data.id
      }
      // Si hay foto nueva, subirla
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

      {/* Formulario crear/editar */}
      {formOpen && (
        <div className="bg-white rounded-xl border shadow-sm p-4 space-y-3">
          <h3 className="font-bold text-gray-900">{editando ? 'Editar Cancha' : 'Nueva Cancha'}</h3>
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
            <div className="col-span-2">
              <label className="label">Foto de la cancha (opcional, máx. 5 MB)</label>
              {fotoPreview && (
                <img
                  src={fotoPreview}
                  alt="Preview"
                  className="w-full h-36 object-cover rounded-xl border mb-2"
                />
              )}
              <input
                type="file"
                accept="image/*"
                className="input text-sm py-1.5"
                onChange={handleFotoChange}
              />
              {fotoFile && (
                <p className="text-xs text-gray-500 mt-1">Archivo: {fotoFile.name}</p>
              )}
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={handleGuardar} disabled={saving} className="btn-primary py-2">
              {saving ? 'Guardando...' : editando ? 'Actualizar' : 'Crear Cancha'}
            </button>
            <button onClick={() => setFormOpen(false)} className="btn-secondary py-2">
              Cancelar
            </button>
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
    negocio_nombre: '', yape_numero: '', yape_nombre: '', negocio_logo: '',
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
          negocio_nombre: map.negocio_nombre || '',
          yape_numero:    map.yape_numero    || '',
          yape_nombre:    map.yape_nombre    || '',
          negocio_logo:   map.negocio_logo   || '',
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
      await Promise.all([
        updateConfig('negocio_nombre', form.negocio_nombre),
        updateConfig('yape_numero',    form.yape_numero),
        updateConfig('yape_nombre',    form.yape_nombre),
      ])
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
          <div>
            <label className="label">Logo del negocio</label>
            {form.negocio_logo && (
              <img src={form.negocio_logo} alt="Logo actual" className="h-16 rounded-lg border object-contain mb-2" />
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
            {logoFile && (
              <p className="text-xs text-gray-500 mt-1">Archivo: {logoFile.name}</p>
            )}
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
// PANEL PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════

const NAV_TABS = [
  { id: 'reservas',  label: '📋 Reservas' },
  { id: 'canchas',   label: '⚽ Canchas'  },
  { id: 'config',    label: '⚙️ Config'   },
]

export default function AdminPanel() {
  const navigate = useNavigate()
  const [seccion, setSeccion] = useState('reservas')
  const [notification, setNotification] = useState(null)

  const showNotification = useCallback((msg, type = 'success') => {
    setNotification({ msg, type })
    setTimeout(() => setNotification(null), 3500)
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('admin_token')
    navigate('/admin/login')
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <Toast notification={notification} />

      {/* Header */}
      <header className="bg-gray-900 text-white px-4 py-4 shadow-lg sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">⚽</span>
            <div>
              <h1 className="font-bold text-lg">Panel Admin</h1>
              <p className="text-gray-400 text-xs flex items-center gap-1">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse inline-block"></span>
                En vivo
              </p>
            </div>
          </div>
          <button onClick={handleLogout} className="text-gray-400 hover:text-white text-sm">
            Salir →
          </button>
        </div>
      </header>

      {/* Nav secciones */}
      <div className="bg-white border-b sticky top-[72px] z-30">
        <div className="max-w-4xl mx-auto px-4 flex gap-1">
          {NAV_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setSeccion(tab.id)}
              className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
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
        {seccion === 'reservas' && <SeccionReservas showNotification={showNotification} />}
        {seccion === 'canchas'  && <SeccionCanchas  showNotification={showNotification} />}
        {seccion === 'config'   && <SeccionConfig   showNotification={showNotification} />}
      </div>
    </div>
  )
}
