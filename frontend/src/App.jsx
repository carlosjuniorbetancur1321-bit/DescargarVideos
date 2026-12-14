
import { useState } from 'react'
import {
  Download,
  Link as LinkIcon,
  Video,
  Music,
  Search,
  Clipboard,
  CheckCircle2,
  AlertCircle,
  MonitorPlay,
  X
} from 'lucide-react'
import './App.css'

const API_URL = 'http://127.0.0.1:8000'

function App() {
  const [url, setUrl] = useState('')
  const [format, setFormat] = useState('mp4')
  const [video, setVideo] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)

  // Identificar la plataforma y preparar la vista previa
  function getVideoInfo(link) {
    try {
      const parsed = new URL(link)
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '')

      if (
        host === 'youtube.com' ||
        host === 'm.youtube.com' ||
        host === 'youtu.be' ||
        host === 'youtube-nocookie.com'
      ) {
        let id = ''

        if (host === 'youtu.be') {
          id = parsed.pathname.split('/')[1] || ''
        } else {
          id = parsed.searchParams.get('v') || ''

          if (!id && parsed.pathname.startsWith('/shorts/')) {
            id = parsed.pathname.split('/')[2] || ''
          }

          if (!id && parsed.pathname.startsWith('/embed/')) {
            id = parsed.pathname.split('/')[2] || ''
          }
        }

        if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
          return null
        }

        return {
          platform: 'YouTube',
          id,
          embed: `https://www.youtube-nocookie.com/embed/${id}`
        }
      }

      if (
        host === 'facebook.com' ||
        host === 'm.facebook.com' ||
        host === 'fb.watch'
      ) {
        return {
          platform: 'Facebook',
          id: null,
          embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(link)}&show_text=false`
        }
      }

      return null
    } catch {
      return null
    }
  }

  // Buscar información del video
  async function searchVideo() {
    if (loading || downloading) return

    setError('')
    setVideo(null)

    const cleanUrl = url.trim()

    if (!cleanUrl) {
      setError('Primero pega el enlace del video.')
      return
    }

    const result = getVideoInfo(cleanUrl)

    if (!result) {
      setError(
        'El enlace no es válido o no pertenece a YouTube o Facebook. Comprueba que esté completo.'
      )
      return
    }

    setLoading(true)

    try {
      const response = await fetch(`${API_URL}/api/info`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          url: cleanUrl
        })
      })

      let data

      try {
        data = await response.json()
      } catch {
        throw new Error('El servidor respondió con un formato inesperado.')
      }

      if (!response.ok) {
        throw new Error(
          data.detail || 'No se pudo obtener la información del video.'
        )
      }

      setVideo({
        ...result,
        title: data.title || 'Video sin título',
        thumbnail: data.thumbnail || null,
        duration: data.duration,
        uploader: data.uploader || 'No disponible',
        platformName: data.platform
      })

    } catch (err) {
      setError(
        err.message ||
        'No se pudo conectar con el servidor. Comprueba que el backend esté encendido.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Descargar MP4 o MP3
  async function handleDownload() {
    if (!video) {
      setError('Primero debes buscar un video.')
      return
    }

    if (downloading || loading) return

    setError('')
    setDownloading(true)

    try {
      const response = await fetch(`${API_URL}/api/download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          url: url.trim(),
          format
        })
      })

      if (!response.ok) {
        let message = 'No se pudo descargar el archivo.'

        try {
          const data = await response.json()
          message = data.detail || message
        } catch {
          // Se conserva el mensaje predeterminado.
        }

        throw new Error(message)
      }

      const blob = await response.blob()

      if (!blob.size) {
        throw new Error('El archivo recibido está vacío.')
      }

      const downloadUrl = window.URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = downloadUrl
      link.download = format === 'mp4'
        ? 'video_descargado.mp4'
        : 'audio_descargado.mp3'

      document.body.appendChild(link)
      link.click()
      link.remove()

      window.setTimeout(() => {
        window.URL.revokeObjectURL(downloadUrl)
      }, 2000)

    } catch (err) {
      setError(
        err.message ||
        'Error al descargar. Comprueba que el backend esté encendido.'
      )
    } finally {
      setDownloading(false)
    }
  }

  // Pegar enlace
  async function pasteLink() {
    try {
      const text = await navigator.clipboard.readText()

      setUrl(text)
      setVideo(null)
      setError('')
    } catch {
      setError(
        'No se pudo acceder al portapapeles. Pega el enlace manualmente.'
      )
    }
  }

  // Limpiar formulario
  function clearVideo() {
    setVideo(null)
    setUrl('')
    setError('')
  }

  // Formatear duración
  function formatDuration(seconds) {
    if (
      seconds === null ||
      seconds === undefined ||
      !Number.isFinite(Number(seconds))
    ) {
      return 'No disponible'
    }

    const totalSeconds = Number(seconds)
    const minutes = Math.floor(totalSeconds / 60)
    const remainingSeconds = Math.floor(totalSeconds % 60)

    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60)
      const remainingMinutes = minutes % 60

      return `${hours}:${String(remainingMinutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
    }

    return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
  }

  return (
    <div className="min-h-screen bg-[#080D19] text-white">

      {/* ENCABEZADO */}
      <header className="border-b border-white/10 bg-[#0B1220]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 shadow-lg shadow-blue-600/20">
              <Download size={23} />
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-tight">
                Video<span className="text-blue-400">Downloader</span>
              </h2>

              <p className="text-xs text-gray-500">
                Tu contenido, tu formato
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-green-500/20 bg-green-500/10 px-4 py-2 sm:flex">
            <span className="h-2 w-2 rounded-full bg-green-400"></span>

            <span className="text-xs font-medium text-green-400">
              Aplicación lista
            </span>
          </div>

        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 pb-16 pt-14">

        {/* TITULO */}
        <section className="mb-12 text-center">

          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-2 text-xs font-semibold text-blue-400">
            <Download size={14} />
            DESCARGADOR MULTIMEDIA
          </div>

          <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
            DESCARGA VIDEOS

            <span className="mt-2 block text-blue-500">
              EN MP4 O MP3
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-gray-400 sm:text-base">
            Pega el enlace de tu video, visualiza el contenido y
            selecciona el formato que deseas utilizar.
          </p>

          <div className="mt-5 flex justify-center gap-5 text-xs text-gray-500">
            <span className="flex items-center gap-2">
              <span className="text-red-500 font-bold text-sm">▶</span>
              YouTube
            </span>

            <span className="flex items-center gap-2">
              <span className="text-base font-black text-blue-500">f</span>
              Facebook
            </span>
          </div>

        </section>

        {/* CAMPO DE ENLACE */}
        <section className="rounded-2xl border border-white/10 bg-[#111A2B] p-5 shadow-2xl shadow-black/20 sm:p-8">

          <label className="mb-3 block text-sm font-semibold text-gray-300">
            ENLACE DEL VIDEO
          </label>

          <div className="flex flex-col gap-3 sm:flex-row">

            <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/10 bg-[#080D19] px-4 transition focus-within:border-blue-500">

              <LinkIcon size={19} className="shrink-0 text-blue-400" />

              <input
                type="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value)
                  setVideo(null)
                  setError('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    searchVideo()
                  }
                }}
                placeholder="Pega aquí el enlace de tu video..."
                className="w-full min-w-0 bg-transparent py-4 text-sm text-white outline-none placeholder:text-gray-600"
              />

              {url && (
                <button
                  onClick={clearVideo}
                  title="Limpiar"
                  type="button"
                >
                  <X size={18} className="text-gray-500 hover:text-white" />
                </button>
              )}

            </div>

            <button
              onClick={pasteLink}
              type="button"
              className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-5 py-4 text-sm text-gray-300 transition hover:bg-white/5"
            >
              <Clipboard size={17} />
              Pegar
            </button>

          </div>

          {/* BOTON BUSCAR */}
          <button
            onClick={searchVideo}
            disabled={loading || downloading}
            type="button"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-4 font-bold transition hover:bg-blue-500 disabled:opacity-60"
          >
            {loading && (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
            )}

            {!loading && <Search size={20} />}

            {loading ? 'Consultando video...' : 'Buscar video'}
          </button>

          {/* ERRORES */}
          {error && (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

        </section>

        {/* VISTA PREVIA */}
        <section className="mt-8">

          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold">
              Vista previa del video
            </h3>

            {video && (
              <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs text-blue-400">
                {video.platform}
              </span>
            )}
          </div>

          <div className="video-preview relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#111A2B]">

            {video ? (
              <iframe
                key={video.embed}
                src={video.embed}
                title="Vista previa del video"
                className="absolute inset-0 h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <div className="flex flex-col items-center text-center">

                <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-500/10">
                  <MonitorPlay size={40} className="text-blue-400" />
                </div>

                <p className="font-semibold text-gray-300">
                  Tu video aparecerá aquí
                </p>

                <p className="mt-2 text-xs text-gray-500">
                  Pega un enlace y presiona Buscar video
                </p>

              </div>
            )}

          </div>

          {/* INFORMACION DEL VIDEO */}
          {video && (
            <>
              <div className="mt-3 flex items-center gap-2 text-xs text-green-400">
                <CheckCircle2 size={16} />
                Información obtenida del servidor.
              </div>

              <div className="mt-4 rounded-xl border border-white/10 bg-[#111A2B] p-5">

                <div className="flex flex-col gap-4 sm:flex-row">

                  {video.thumbnail && (
                    <img
                      src={video.thumbnail}
                      alt="Miniatura del video"
                      className="h-28 w-full rounded-lg object-cover sm:w-44"
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-white">
                      {video.title || 'Video sin título'}
                    </h4>

                    <p className="mt-2 text-sm text-gray-400">
                      Autor: {video.uploader || 'No disponible'}
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      Duración: {formatDuration(video.duration)}
                    </p>
                  </div>

                </div>

              </div>
            </>
          )}

        </section>

        {/* SELECCION DE FORMATO */}
        <section className="mt-8 rounded-2xl border border-white/10 bg-[#111A2B] p-5 sm:p-8">

          <h3 className="mb-2 text-lg font-bold">
            Selecciona el formato
          </h3>

          <p className="mb-5 text-sm text-gray-500">
            Elige cómo quieres guardar tu contenido.
          </p>

          <div className="grid grid-cols-2 gap-4">

            {/* MP4 */}
            <button
              onClick={() => setFormat('mp4')}
              type="button"
              disabled={downloading}
              className={`format-card rounded-xl border p-5 text-left transition ${
                format === 'mp4'
                  ? 'selected-format border-blue-500 bg-blue-500/10'
                  : 'border-white/10 bg-[#080D19] hover:border-white/30'
              }`}
            >
              <Video
                size={30}
                className={format === 'mp4' ? 'text-blue-400' : 'text-gray-500'}
              />

              <h4 className="mt-4 text-xl font-black">
                MP4
              </h4>

              <p className="mt-1 text-xs text-gray-500">
                Descargar video
              </p>

              {format === 'mp4' && (
                <span className="mt-3 inline-block text-xs font-semibold text-blue-400">
                  ✓ Seleccionado
                </span>
              )}
            </button>

            {/* MP3 */}
            <button
              onClick={() => setFormat('mp3')}
              type="button"
              disabled={downloading}
              className={`format-card rounded-xl border p-5 text-left transition ${
                format === 'mp3'
                  ? 'selected-format border-blue-500 bg-blue-500/10'
                  : 'border-white/10 bg-[#080D19] hover:border-white/30'
              }`}
            >
              <Music
                size={30}
                className={format === 'mp3' ? 'text-blue-400' : 'text-gray-500'}
              />

              <h4 className="mt-4 text-xl font-black">
                MP3
              </h4>

              <p className="mt-1 text-xs text-gray-500">
                Extraer audio
              </p>

              {format === 'mp3' && (
                <span className="mt-3 inline-block text-xs font-semibold text-blue-400">
                  ✓ Seleccionado
                </span>
              )}
            </button>

          </div>

          {/* BOTON DESCARGAR */}
          <button
            onClick={handleDownload}
            disabled={!video || downloading || loading}
            type="button"
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-green-600 py-4 font-bold text-white transition hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {downloading && (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
            )}

            {!downloading && <Download size={21} />}

            {downloading
              ? 'Preparando descarga...'
              : `Descargar ${format.toUpperCase()}`}
          </button>

          <p className="mt-3 text-center text-xs text-gray-500">
            Solo descarga contenido propio o autorizado.
          </p>

        </section>

      </main>

      {/* PIE DE PAGINA */}
      <footer className="border-t border-white/10 px-5 py-7 text-center">

        <p className="text-sm font-semibold text-gray-400">
          VideoDownloader
        </p>

        <p className="mt-2 text-xs text-gray-600">
          Herramienta para gestionar tu contenido multimedia.
        </p>

      </footer>

    </div>
  )
}

export default App
