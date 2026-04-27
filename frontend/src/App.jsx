import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import Horarios from './pages/Horarios'
import Reserva from './pages/Reserva'
import Comprobante from './pages/Comprobante'
import Estado from './pages/Estado'
import AdminLogin from './pages/AdminLogin'
import AdminPanel from './pages/AdminPanel'
import ClienteLogin from './pages/ClienteLogin'
import Perfil from './pages/Perfil'
import { getPublicConfig } from './lib/api'
import { applyTheme } from './themes'

function PrivateRoute({ children }) {
  const token = localStorage.getItem('admin_token')
  if (!token) return <Navigate to="/admin/login" replace />
  try {
    const { role } = JSON.parse(atob(token.split('.')[1]))
    if (role !== 'admin') return <Navigate to="/" replace />
  } catch {
    return <Navigate to="/admin/login" replace />
  }
  return children
}

const APP_VERSION = '2'
const KEEP_KEYS = ['admin_token', 'cliente_user', 'negocio_logo', 'negocio_nombre', 'canchaId', 'tema_activo']

export default function App() {
  useEffect(() => {
    // Limpiar localStorage si la versión de la app cambió
    if (localStorage.getItem('app_version') !== APP_VERSION) {
      const saved = {}
      KEEP_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) saved[k] = v })
      localStorage.clear()
      Object.entries(saved).forEach(([k, v]) => localStorage.setItem(k, v))
      localStorage.setItem('app_version', APP_VERSION)
    }

    // Aplicar tema cacheado inmediatamente para evitar flash
    const cached = localStorage.getItem('tema_activo') || 'verde'
    applyTheme(cached)

    // Luego sincronizar con el servidor
    getPublicConfig()
      .then(res => {
        const map = {}
        res.data.forEach(e => { map[e.clave] = e.valor })
        const tema = map.tema_activo || 'verde'
        applyTheme(tema)
        if (map.negocio_logo) localStorage.setItem('negocio_logo', map.negocio_logo)
        else localStorage.removeItem('negocio_logo')
        if (map.negocio_nombre) localStorage.setItem('negocio_nombre', map.negocio_nombre)
      })
      .catch(() => {})
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        {/* Cliente */}
        <Route path="/" element={<Home />} />
        <Route path="/horarios/:canchaId" element={<Horarios />} />
        <Route path="/reserva/:canchaId" element={<Reserva />} />
        <Route path="/comprobante/:reservaId" element={<Comprobante />} />
        <Route path="/estado/:reservaId" element={<Estado />} />
        <Route path="/login" element={<ClienteLogin />} />
        <Route path="/perfil" element={<Perfil />} />

        {/* Admin */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin"
          element={
            <PrivateRoute>
              <AdminPanel />
            </PrivateRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}
