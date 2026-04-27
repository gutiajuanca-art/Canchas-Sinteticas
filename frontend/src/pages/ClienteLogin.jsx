import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { registerCliente, loginCliente } from '../lib/api'

export default function ClienteLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const redirect = location.state?.redirect || '/'

  const [tab, setTab] = useState('login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Login
  const [celularLogin, setCelularLogin] = useState('')
  const [passwordLogin, setPasswordLogin] = useState('')

  // Registro
  const [nombre, setNombre] = useState('')
  const [celularReg, setCelularReg] = useState('')
  const [dni, setDni] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await loginCliente({ celular: celularLogin, password: passwordLogin })
      const { access_token, role, user } = res.data
      if (role === 'admin') {
        localStorage.setItem('admin_token', access_token)
        navigate('/admin', { replace: true })
      } else {
        localStorage.setItem('cliente_token', access_token)
        localStorage.setItem('cliente_user', JSON.stringify(user))
        navigate(redirect, { replace: true })
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Celular o contraseña incorrectos')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setError('')
    if (celularReg.replace(/\D/g, '').length < 9) {
      setError('Ingresa un número de celular válido (9 dígitos)')
      return
    }
    if (dni.length < 8) {
      setError('El DNI debe tener al menos 8 caracteres')
      return
    }
    setLoading(true)
    try {
      const res = await registerCliente({ nombre, celular: celularReg, dni })
      localStorage.setItem('cliente_token', res.data.access_token)
      localStorage.setItem('cliente_user', JSON.stringify(res.data.user))
      navigate(redirect, { replace: true })
    } catch (err) {
      const msg = err.response?.data?.message
      setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Error al registrarse')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <span className="text-5xl">⚽</span>
          <h1 className="text-gray-900 text-2xl font-bold mt-3">Mi Cuenta</h1>
          <p className="text-gray-500 text-sm mt-1">Canchas Sintéticas</p>
        </div>

        {/* Tabs */}
        <div className="flex bg-gray-100 rounded-2xl p-1 mb-4">
          <button
            onClick={() => { setTab('login'); setError('') }}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${
              tab === 'login'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Ingresar
          </button>
          <button
            onClick={() => { setTab('registro'); setError('') }}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${
              tab === 'registro'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Registrarse
          </button>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
          {tab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="label">📱 Número de celular</label>
                <input
                  type="tel"
                  value={celularLogin}
                  onChange={e => setCelularLogin(e.target.value)}
                  placeholder="987654321"
                  className="input"
                  autoComplete="tel"
                  maxLength={9}
                />
              </div>
              <div>
                <label className="label">🔑 Contraseña (tu DNI)</label>
                <input
                  type="password"
                  value={passwordLogin}
                  onChange={e => setPasswordLogin(e.target.value)}
                  placeholder="••••••••"
                  className="input"
                  autoComplete="current-password"
                />
              </div>
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 text-sm">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={loading || !celularLogin || !passwordLogin}
                className="btn-primary"
              >
                {loading ? 'Ingresando...' : 'Ingresar'}
              </button>
              <p className="text-center text-xs text-gray-400 pt-1">
                ¿Olvidaste tu contraseña?{' '}
                <span className="text-gray-500">Contacta al administrador del local</span>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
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
                <label className="label">📱 Número de celular</label>
                <input
                  type="tel"
                  value={celularReg}
                  onChange={e => setCelularReg(e.target.value)}
                  placeholder="987654321"
                  className="input"
                  autoComplete="tel"
                  maxLength={9}
                />
              </div>
              <div>
                <label className="label">🪪 DNI (será tu contraseña)</label>
                <input
                  type="text"
                  value={dni}
                  onChange={e => setDni(e.target.value)}
                  placeholder="12345678"
                  className="input"
                  autoComplete="off"
                  maxLength={12}
                />
                <p className="text-xs text-gray-400 mt-1">Tu DNI se usará como contraseña inicial</p>
              </div>
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 text-sm">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={loading || !nombre || !celularReg || !dni}
                className="btn-primary"
              >
                {loading ? 'Registrando...' : 'Crear Cuenta'}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-gray-400 text-xs mt-4">
          <button onClick={() => navigate('/')} className="hover:text-gray-600">
            Continuar sin cuenta
          </button>
        </p>
      </div>
    </div>
  )
}
