
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask
from pydantic import BaseModel
from urllib.parse import urlparse
import yt_dlp
import tempfile
import shutil
import os
import glob

app = FastAPI(
    title="VideoDownloader API",
    description="Servidor para procesar contenido multimedia autorizado",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class VideoRequest(BaseModel):
    url: str

class DownloadRequest(BaseModel):
    url: str
    format: str

def validate_url(url):
    try:
        parsed = urlparse(url.strip())
        host = (parsed.hostname or "").lower()

        allowed_domains = [
            "youtube.com",
            "youtu.be",
            "youtube-nocookie.com",
            "facebook.com",
            "fb.watch"
        ]

        valid_domain = any(
            host == domain or host.endswith("." + domain)
            for domain in allowed_domains
        )

        return parsed.scheme == "https" and valid_domain

    except Exception:
        return False

@app.get("/")
def home():
    return {
        "message": "VideoDownloader API funcionando",
        "status": "online"
    }

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "message": "El servidor está funcionando correctamente"
    }

@app.post("/api/info")
def get_video_info(request: VideoRequest):
    url = request.url.strip()

    if not validate_url(url):
        raise HTTPException(
            status_code=400,
            detail="El enlace debe ser HTTPS y pertenecer a YouTube o Facebook."
        )

    options = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "noplaylist": True
    }

    try:
        with yt_dlp.YoutubeDL(options) as ydl:
            info = ydl.extract_info(url, download=False)

            if not info:
                raise ValueError("No se pudo obtener información.")

            return {
                "success": True,
                "title": info.get("title", "Video sin título"),
                "thumbnail": info.get("thumbnail"),
                "duration": info.get("duration"),
                "uploader": info.get("uploader"),
                "platform": info.get("extractor_key"),
                "webpage_url": info.get("webpage_url")
            }

    except Exception:
        raise HTTPException(
            status_code=400,
            detail=(
                "No se pudo obtener la información. "
                "Comprueba que el contenido sea accesible y que tengas autorización."
            )
        )

@app.post("/api/download")
def download_video(request: DownloadRequest):
    url = request.url.strip()
    selected_format = request.format.lower()

    if not validate_url(url):
        raise HTTPException(
            status_code=400,
            detail="El enlace no es válido."
        )

    if selected_format not in ["mp4", "mp3"]:
        raise HTTPException(
            status_code=400,
            detail="Formato no válido. Selecciona MP4 o MP3."
        )

    temp_dir = tempfile.mkdtemp(prefix="videodownloader_")

    options = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "outtmpl": os.path.join(temp_dir, "%(title).150s.%(ext)s"),
        "socket_timeout": 30,
        "max_filesize": 500 * 1024 * 1024,
        "overwrites": True
    }

    if selected_format == "mp4":
        options.update({
            "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
            "merge_output_format": "mp4",
            "postprocessors": [
                {
                    "key": "FFmpegVideoRemuxer",
                    "preferedformat": "mp4"
                }
            ]
        })

    else:
        options.update({
            "format": "bestaudio/best",
            "postprocessors": [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "mp3",
                    "preferredquality": "192"
                }
            ]
        })

    try:
        with yt_dlp.YoutubeDL(options) as ydl:
            ydl.download([url])

        extension = ".mp4" if selected_format == "mp4" else ".mp3"

        files = glob.glob(os.path.join(temp_dir, "*"))
        matching_files = [
            path for path in files
            if os.path.isfile(path)
            and path.lower().endswith(extension)
        ]

        if not matching_files:
            raise Exception(
                "No se encontró el archivo procesado. "
                "Puede que el formato no esté disponible."
            )

        file_path = matching_files[0]

        return FileResponse(
            path=file_path,
            media_type="video/mp4" if selected_format == "mp4" else "audio/mpeg",
            filename=f"video_descargado{extension}",
            background=BackgroundTask(
                shutil.rmtree,
                temp_dir,
                ignore_errors=True
            )
        )

    except Exception:
        shutil.rmtree(temp_dir, ignore_errors=True)

        raise HTTPException(
            status_code=400,
            detail=(
                "No se pudo descargar este contenido. "
                "Comprueba que sea accesible, que tengas autorización "
                "y que permita el formato seleccionado."
            )
        )

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app:app",
        host="127.0.0.1",
        port=8000,
        reload=True
    )
