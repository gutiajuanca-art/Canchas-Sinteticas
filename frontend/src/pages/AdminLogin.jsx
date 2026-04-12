import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loginAdmin } from '../lib/api'

export default function AdminLogin() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!password) return
    setLoading(true)
    setError('')

    try {
      const res = await loginAdmin(password)
      localStorage.setItem('admin_token', res.data.access_token)
      navigate('/admin')
    } catch {
      setError('Contraseña incorrecta')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="text-5xl">⚽</span>
          <h1 className="text-white text-2xl font-bold mt-3">Panel Administrador</h1>
          <p className="text-gray-400 text-sm mt-1">Canchas Sintéticas</p>
        </div>

        <form onSubmit={handleLogin} className="bg-white rounded-2xl p-6 shadow-2xl space-y-4">
          <div>
            <label className="label">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input"
              autoFocus
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 text-sm text-center">
              ❌ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="btn-primary"
          >
            {loading ? 'Ingresando...' : 'Ingresar al Panel'}
          </button>
        </form>

        <p className="text-center text-gray-500 text-xs mt-4">
          ¿Eres cliente?{' '}
          <a href="/" className="text-green-400 hover:underline">Ir a reservas</a>
        </p>
      </div>
    </div>
  )
}
