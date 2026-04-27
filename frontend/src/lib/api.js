import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('admin_token')
      window.location.href = '/admin/login'
    }
    return Promise.reject(err)
  },
)

// Instancia separada para endpoints de cliente (no redirige a /admin/login)
const clienteApi = axios.create({
  baseURL: API_URL,
  timeout: 15000,
})

clienteApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('cliente_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ─── Canchas (público) ─────────────────────────────────────────────────────
export const getCanchas = () => api.get('/canchas')
export const getDisponibilidad = (canchaId, fecha) =>
  api.get(`/canchas/${canchaId}/disponibilidad?fecha=${fecha}`)

// ─── Canchas (admin) ───────────────────────────────────────────────────────
export const getAllCanchasAdmin = () => api.get('/canchas/admin')
export const getMatrizDisponibilidad = (fecha) =>
  api.get(`/canchas/matriz?fecha=${fecha}`)
export const crearCancha = (data) => api.post('/canchas', data)
export const actualizarCancha = (id, data) => api.put(`/canchas/${id}`, data)
export const toggleCancha = (id) => api.patch(`/canchas/${id}/toggle`)
export const bloquearSlot = (canchaId, data) =>
  api.post(`/canchas/${canchaId}/bloquear`, data)
export const uploadCanchaFoto = (canchaId, formData) =>
  api.post(`/canchas/${canchaId}/foto`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
export const agregarFotoCancha = (canchaId, formData) =>
  api.post(`/canchas/${canchaId}/fotos`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
export const eliminarFotoCancha = (canchaId, index) =>
  api.delete(`/canchas/${canchaId}/fotos/${index}`)
export const crearTarifa = (canchaId, data) => api.post(`/canchas/${canchaId}/tarifas`, data)
export const actualizarTarifa = (canchaId, tarifaId, data) =>
  api.patch(`/canchas/${canchaId}/tarifas/${tarifaId}`, data)
export const eliminarTarifa = (canchaId, tarifaId) =>
  api.delete(`/canchas/${canchaId}/tarifas/${tarifaId}`)

// ─── Reservas (público) ────────────────────────────────────────────────────
export const crearReserva = (data) => api.post('/reservas', data)
export const getReserva = (id) => api.get(`/reservas/${id}`)
export const getMisReservas = (telefono) =>
  api.get(`/reservas/mis?telefono=${encodeURIComponent(telefono)}`)
export const marcarEfectivo = (id) => api.patch(`/reservas/${id}/efectivo`)
export const canjearPuntos = (id) => clienteApi.patch(`/reservas/${id}/canjear-puntos`)
export const subirComprobante = (id, formData) =>
  api.post(`/reservas/${id}/comprobante`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
export const uploadComprobanteTemp = (formData) =>
  api.post('/reservas/upload-comprobante', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })

// ─── Reservas (admin) ──────────────────────────────────────────────────────
export const getTodasReservas = (params = {}) =>
  api.get('/reservas', { params })
export const aprobarReserva = (id) => api.patch(`/reservas/${id}/aprobar`)
export const rechazarReserva = (id, motivo) =>
  api.patch(`/reservas/${id}/rechazar`, { motivo })
export const eliminarReserva = (id) => api.delete(`/reservas/${id}`)

// ─── Auth ──────────────────────────────────────────────────────────────────
export const loginAdmin = (password) => api.post('/auth/login', { password })

// ─── Auth cliente ──────────────────────────────────────────────────────────
export const registerCliente = (data) => clienteApi.post('/auth/register', data)
export const loginCliente = (data) => clienteApi.post('/auth/login-cliente', data)
export const getMe = () => clienteApi.get('/auth/me')
export const updateMe = (data) => clienteApi.patch('/auth/me', data)

// ─── Admin: usuarios ───────────────────────────────────────────────────────
export const getUsuarios = () => api.get('/auth/usuarios')
export const getUsuario = (id) => api.get(`/auth/usuarios/${id}`)
export const getUsuarioPassword = (id) => api.get(`/auth/usuarios/${id}/password`)
export const editarUsuario = (id, data) => api.patch(`/auth/usuarios/${id}`, data)
export const eliminarUsuario = (id) => api.delete(`/auth/usuarios/${id}`)
export const toggleAdmin = (id) => api.patch(`/auth/usuarios/${id}/toggle-admin`)

// ─── Configuración (público) ───────────────────────────────────────────────
export const getPublicConfig = () => api.get('/config/public')

// ─── Configuración (admin) ────────────────────────────────────────────────
export const getAdminConfig = () => api.get('/config')
export const updateConfig = (clave, valor) => api.put(`/config/${clave}`, { valor })
export const changeAdminPassword = (data) => api.post('/config/password', data)
export const uploadLogo = (formData) =>
  api.post('/config/logo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })

// ─── Push notifications ────────────────────────────────────────────────────
export const getPushVapidKey = () => api.get('/push/vapid-key')
export const subscribePush = (data) => api.post('/push/subscribe', data)
export const unsubscribePush = (endpoint) => api.delete('/push/unsubscribe', { data: { endpoint } })

export { api }
export default api
