import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePwaInstall } from '../hooks/usePwaInstall'

export default function Layout({ children, title, showBack = true }) {
  const navigate = useNavigate()
  const clienteUser = (() => {
    try { return JSON.parse(localStorage.getItem('cliente_user') || 'null') } catch { return null }
  })()
  const logoUrl     = localStorage.getItem('negocio_logo') || null
  const negocioNombre = localStorage.getItem('negocio_nombre') || 'Canchas Sintéticas'
  const { canInstall, install, isIOS } = usePwaInstall()
  const [showIosHint, setShowIosHint] = useState(false)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* iOS install hint */}
      {showIosHint && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
          onClick={() => setShowIosHint(false)}
        >
          <div
            className="bg-white rounded-t-2xl p-6 pb-8 w-full max-w-lg shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <p className="font-bold text-gray-900 text-center mb-3">Instalar app</p>
            <p className="text-sm text-gray-600 text-center leading-relaxed">
              Pulsa el botón <strong>Compartir</strong> (⬆) de Safari y luego
              <strong> "Añadir a pantalla de inicio"</strong>
            </p>
            <button
              onClick={() => setShowIosHint(false)}
              className="mt-5 w-full py-3 bg-green-600 text-white rounded-xl font-semibold"
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-green-600 text-white shadow-md sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
          {showBack && (
            <button
              onClick={() => navigate(-1)}
              className="p-1 rounded-lg hover:bg-green-700 transition-colors shrink-0"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Logo"
                className="h-9 w-9 rounded-lg object-contain bg-white/10 p-0.5 shrink-0"
              />
            ) : (
              <span className="text-2xl shrink-0">⚽</span>
            )}
            <div className="min-w-0">
              <h1 className="font-bold text-lg leading-tight truncate">
                {title || negocioNombre}
              </h1>
              {!title && <p className="text-green-100 text-xs">Reservas en línea</p>}
            </div>
          </div>
          {canInstall && (
            <button
              onClick={isIOS ? () => setShowIosHint(true) : install}
              className="shrink-0 flex items-center gap-1 bg-white/20 hover:bg-white/30 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-white transition-colors"
              title="Instalar app"
            >
              📲 Instalar
            </button>
          )}
          <button
            onClick={() => navigate(clienteUser ? '/perfil' : '/login')}
            className="shrink-0 flex items-center gap-1.5 bg-green-700 hover:bg-green-800 px-3 py-1.5 rounded-xl transition-colors text-sm font-medium"
          >
            {clienteUser ? (
              <>
                <span className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center text-xs font-bold">
                  {clienteUser.nombre?.charAt(0).toUpperCase()}
                </span>
                <span className="hidden sm:inline truncate max-w-20">{clienteUser.nombre?.split(' ')[0]}</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span>Ingresar</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-lg mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  )
}
