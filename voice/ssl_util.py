"""Shared HTTPS downloads for the voice sidecar (Windows cert store → certifi → default)."""
from __future__ import annotations

import os
import ssl
import subprocess
import sys
import threading
import urllib.request
from pathlib import Path

KOKORO_DOWNLOAD_MSG = (
    "No pude bajar la voz: tu antivirus o proxy está bloqueando la conexión segura. "
    "Probá desactivar el escaneo HTTPS del antivirus un momento y tocá Reintentar en Ajustes › Voz."
)

_truststore_install_scheduled = False


class KokoroDownloadError(RuntimeError):
    """Kokoro model files could not be fetched (SSL/network/timeout)."""


def ensure_truststore(log=None) -> bool:
    """Import truststore if present; on ImportError schedule a background pip install (never blocks)."""
    global _truststore_install_scheduled
    try:
        import truststore  # noqa: F401
        return True
    except ImportError:
        pass
    if _truststore_install_scheduled:
        return False
    _truststore_install_scheduled = True

    def _install() -> None:
        try:
            flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            result = subprocess.run(
                [sys.executable, "-m", "pip", "install", "truststore>=0.10.0"],
                timeout=60,
                capture_output=True,
                text=True,
                creationflags=flags,
            )
            if log:
                if result.returncode == 0:
                    log("truststore installed")
                else:
                    err = (result.stderr or result.stdout or "").strip()[:200]
                    log(f"truststore install failed: {err or result.returncode}")
        except Exception as err:
            if log:
                log(f"truststore install failed: {err}")

    threading.Thread(target=_install, name="capri-truststore", daemon=True).start()
    return False


def ssl_context() -> ssl.SSLContext:
    """Prefer the Windows cert store (truststore), then certifi, then defaults."""
    try:
        import truststore
        return truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    except Exception:
        pass
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()



def kokoro_on_disk(models_dir: Path) -> bool:
    """True when both Kokoro files are already present (no first-time download)."""
    dest = Path(models_dir) / "kokoro"
    try:
        return (
            (dest / "kokoro-v1.0.onnx").stat().st_size > 1000
            and (dest / "voices-v1.0.bin").stat().st_size > 1000
        )
    except OSError:
        return False


def download(url: str, dest: Path, log) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 1000:
        return
    log(f"downloading {dest.name}")
    # Per-pid temp: a sidecar still downloading during a reinstall must not collide with the new one.
    tmp = dest.with_suffix(dest.suffix + f".{os.getpid()}.part")
    req = urllib.request.Request(url, headers={"User-Agent": "capri-desktop"})
    try:
        with urllib.request.urlopen(req, context=ssl_context(), timeout=120) as res, open(tmp, "wb") as out:
            out.write(res.read())
    except Exception as err:
        tmp.unlink(missing_ok=True)
        if isinstance(err, ssl.SSLCertVerificationError) or "CERTIFICATE_VERIFY_FAILED" in str(err):
            log(f"download {dest.name} certificate failed: {err} (posible antivirus inspeccionando HTTPS)")
        else:
            log(f"download {dest.name} failed: {err}")
        raise KokoroDownloadError(KOKORO_DOWNLOAD_MSG) from err
    if dest.exists() and dest.stat().st_size > 1000:
        tmp.unlink(missing_ok=True)
    else:
        tmp.replace(dest)
