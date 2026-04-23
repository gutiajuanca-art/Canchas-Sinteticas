import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { subirComprobante } from '../lib/api'

export default function Comprobante() {
  const { reservaId } = useParams()
  const navigate = useNavigate()
  const cameraRef  = useRef(null)
  const galleryRef = useRef(null)

  const [preview, setPreview] = useState(null)
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleFileChange = (e) => {
    const f = e.target.files[0]
    if (!f) return
    if (!f.type.startsWith('image/')) { setError('Por favor selecciona una imagen'); return }
    if (f.size > 5 * 1024 * 1024) { setError('La imagen no puede pesar más de 5MB'); return }
    setFile(f)
    setError('')
    const reader = new FileReader()
    reader.onload = (ev) => setPreview(ev.target.result)
    reader.readAsDataURL(f)
  }

  const handleUpload = async () => {
    if (!file) { setError('Selecciona el comprobante primero'); return }
    setLoading(true)
    setError('')
    const formData = new FormData()
    formData.append('comprobante', file)
    try {
      await subirComprobante(reservaId, formData)
      navigate(`/estado/${reservaId}`)
    } catch (err) {
      const msg = err.response?.data?.message || 'Error al subir el comprobante'
      setError(Array.isArray(msg) ? msg.join(', ') : msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout title="Subir Comprobante">
      <div className="card mb-4 bg-purple-50 border-purple-200">
        <p className="text-sm text-purple-800">
          📸 Sube la captura de tu pago por Yape para que el administrador pueda validarlo.
        </p>
      </div>

      <div className="card space-y-5">
        <div>
          <label className="label">Comprobante de pago (Yape)</label>

          {/* Preview */}
          {preview && (
            <div className="mb-4">
              <img
                src={preview}
                alt="Preview comprobante"
                className="max-h-64 w-full mx-auto rounded-xl shadow-md object-contain border border-gray-100"
              />
              <p className="text-xs text-gray-400 mt-1.5 text-center">Toca un botón abajo para cambiar</p>
            </div>
          )}

          {/* Botones de selección */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex flex-col items-center gap-2 py-5 rounded-2xl border-2 border-dashed border-purple-200 bg-purple-50 hover:bg-purple-100 hover:border-purple-400 transition-colors"
            >
              <span className="text-3xl">📷</span>
              <span className="text-sm font-semibold text-purple-700">Tomar foto</span>
              <span className="text-xs text-purple-400">Abre la cámara</span>
            </button>
            <button
              type="button"
              onClick={() => galleryRef.current?.click()}
              className="flex flex-col items-center gap-2 py-5 rounded-2xl border-2 border-dashed border-green-200 bg-green-50 hover:bg-green-100 hover:border-green-400 transition-colors"
            >
              <span className="text-3xl">🖼️</span>
              <span className="text-sm font-semibold text-green-700">Elegir de galería</span>
              <span className="text-xs text-green-400">Fotos guardadas</span>
            </button>
          </div>

          {/* Input cámara */}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />
          {/* Input galería (sin capture para que abra la galería) */}
          <input ref={galleryRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm">
            ⚠️ {error}
          </div>
        )}

        <button
          onClick={handleUpload}
          disabled={!file || loading}
          className="btn-primary"
        >
          {loading ? 'Subiendo...' : '✅ Enviar Comprobante'}
        </button>
      </div>
    </Layout>
  )
}
