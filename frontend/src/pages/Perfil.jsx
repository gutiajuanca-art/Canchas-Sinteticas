import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getMe, updateMe, getMisReservas } from '../lib/api'

export default function Perfil() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [reservas, setReservas] = useState([])
  const [loading, setLoading] = useState(true)
  const [editando, setEditando] = useState(false)
  const [nombre, setNombre] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const token = localStorage.getItem('cliente_token')
    if (!token) { navigate('/login'); return }

    getMe()
      .then(res => {
        setUser(res.data)
        setNombre(res.data.nombre)
        return getMisReservas(res.data.celular)
      })
      .then(res => setReservas(res.data || []))
      .catch(() => {
        localStorage.removeItem('cliente_token')
        localStorage.removeItem('cliente_user')
        navigate('/login')
      })
      .finally(() => setLoading(false))
  }, [navigate])

  const handleSave = async () => {
    if (!nombre.trim()) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const res = await updateMe({ nombre: nombre.trim() })
      setUser(prev => ({ ...prev, ...res.data }))
      localStorage.setItem('cliente_user', JSON.stringify(res.data))
      setEditando(false)
      setSuccess('Perfil actualizado')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      const msg = err.response?.data?.message
      setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('cliente_token')
    localStorage.removeItem('cliente_user')
    navigate('/')
  }

  const estadoColor = {
    pendiente_pago: 'bg-yellow-100 text-yellow-700',
    pagado: 'bg-blue-100 text-blue-700',
    confirmado: 'bg-green-100 text-green-700',
    rechazado: 'bg-red-100 text-red-700',
    cancelado: 'bg-gray-100 text-gray-600',
  }

  const estadoLabel = {
    pendiente_pago: 'Pendiente',
    pagado: 'Pagado',
    confirmado: 'Confirmado',
    rechazado: 'Rechazado',
    cancelado: 'Cancelado',
  }

  const horaLabel = (h) => {
    const ampm = h >= 12 ? 'PM' : 'AM'
    const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h
    return `${h12}:00 ${ampm}`
  }

  if (loading) return (
    <Layout title="Mi Perfil">
      <div className="text-center py-16">
        <div className="text-4xl animate-bounce mb-3">⚽</div>
        <p className="text-gray-500">Cargando...</p>
      </div>
    </Layout>
  )

  return (
    <Layout title="Mi Perfil">
      {/* Tarjeta de usuario */}
      <div className="card mb-4">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center text-2xl font-bold text-green-700">
            {user?.nombre?.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            {editando ? (
              <input
                type="text"
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                className="input text-sm"
                autoFocus
              />
            ) : (
              <p className="font-bold text-gray-900 truncate">{user?.nombre}</p>
            )}
            <p className="text-gray-500 text-sm">{user?.celular}</p>
          </div>
          <button
            onClick={() => { setEditando(!editando); setError('') }}
            className="text-sm text-green-600 hover:text-green-800 font-medium"
          >
            {editando ? 'Cancelar' : 'Editar'}
          </button>
        </div>

        {editando && (
          <>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 text-sm mb-3">
                {error}
              </div>
            )}
            <button
              onClick={handleSave}
              disabled={saving || !nombre.trim()}
              className="btn-primary text-sm py-2"
            >
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl p-3 text-sm">
            {success}
          </div>
        )}

        {/* Puntos con barra de progreso */}
        <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xl">⭐</span>
              <p className="text-sm font-semibold text-amber-700">Mis puntos</p>
            </div>
            <p className="text-2xl font-bold text-amber-700">{user?.puntos || 0}</p>
          </div>
          <div className="w-full bg-amber-200 rounded-full h-2.5 mb-2">
            <div
              className="bg-amber-500 h-2.5 rounded-full transition-all"
              style={{ width: `${Math.min((user?.puntos || 0), 100)}%` }}
            />
          </div>
          {(user?.puntos || 0) >= 100 ? (
            <p className="text-xs text-green-700 font-semibold">¡Tienes una reserva gratis disponible!</p>
          ) : (
            <p className="text-xs text-amber-600">
              Te faltan <strong>{100 - (user?.puntos || 0)}</strong> puntos para una reserva gratis
            </p>
          )}
        </div>
      </div>

      {/* Historial de reservas */}
      <div className="mb-4">
        <h2 className="font-bold text-gray-900 mb-3">Mis Reservas</h2>
        {reservas.length === 0 ? (
          <div className="card text-center py-8">
            <p className="text-3xl mb-2">📋</p>
            <p className="text-gray-500 text-sm">Aún no tienes reservas</p>
            <button
              onClick={() => navigate('/')}
              className="mt-3 text-green-600 text-sm font-medium hover:underline"
            >
              Reservar una cancha →
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {reservas.map(r => (
              <button
                key={r.id}
                onClick={() => navigate(`/estado/${r.id}`)}
                className="card w-full text-left hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{r.cancha?.nombre}</p>
                    <p className="text-sm text-gray-500">
                      {new Date(r.fecha + 'T12:00:00').toLocaleDateString('es-PE', {
                        day: 'numeric', month: 'short', year: 'numeric',
                      })}
                      {' · '}
                      {horaLabel(r.hora_inicio)} – {horaLabel(r.hora_fin)}
                    </p>
                    <p className="text-sm font-medium text-gray-700 mt-0.5">
                      S/ {Number(r.monto).toFixed(2)}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full shrink-0 ${estadoColor[r.estado] || 'bg-gray-100 text-gray-600'}`}>
                    {estadoLabel[r.estado] || r.estado}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cerrar sesión */}
      <button
        onClick={handleLogout}
        className="w-full py-3 rounded-xl border-2 border-red-200 text-red-500 font-semibold text-sm hover:bg-red-50 transition-colors"
      >
        Cerrar sesión
      </button>
    </Layout>
  )
}
