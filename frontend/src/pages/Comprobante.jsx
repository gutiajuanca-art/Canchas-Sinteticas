import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { subirComprobante } from '../lib/api'

export default function Comprobante() {
  const { reservaId } = useParams()
  const navigate = useNavigate()
  const fileRef = useRef(null)

  const [preview, setPreview] = useState(null)
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleFileChange = (e) => {
    const f = e.target.files[0]
    if (!f) return

    if (!f.type.startsWith('image/')) {
      setError('Por favor selecciona una imagen')
      return
    }
    if (f.size > 5 * 1024 * 1024) {
      setError('La imagen no puede pesar más de 5MB')
      return
    }

    setFile(f)
    setError('')
    const reader = new FileReader()
    reader.onload = (e) => setPreview(e.target.result)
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
          📸 Sube la captura de pantalla de tu pago por Yape para que el administrador pueda validarlo.
        </p>
      </div>

      <div className="card space-y-5">
        <div>
          <label className="label">Comprobante de pago (Yape)</label>

          {/* Drop zone */}
          <div
            onClick={() => fileRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
              preview ? 'border-green-400 bg-green-50' : 'border-gray-300 hover:border-green-400 bg-gray-50'
            }`}
          >
            {preview ? (
              <div>
                <img
                  src={preview}
                  alt="Preview comprobante"
                  className="max-h-64 mx-auto rounded-lg shadow-md object-contain"
                />
                <p className="text-xs text-gray-500 mt-2">Toca para cambiar imagen</p>
              </div>
            ) : (
              <div>
                <div className="text-4xl mb-2">📷</div>
                <p className="font-medium text-gray-700">Toca para seleccionar imagen</p>
                <p className="text-xs text-gray-400 mt-1">JPG, PNG · Máximo 5MB</p>
              </div>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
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
