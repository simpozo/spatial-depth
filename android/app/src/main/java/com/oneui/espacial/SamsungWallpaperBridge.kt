package com.oneui.espacial

import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.Handler
import android.os.Looper
import android.util.AtomicFile
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors

/** Bounded, chunked transfer: never pass two full base64 images in one WebView call. */
class SamsungWallpaperBridge(private val context: Context) {
    private data class Transfer(val id: String, val dir: File, val intensity: Int)
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val root = File(context.filesDir, "live_wallpaper")
    private var pending: Transfer? = null
    @Volatile private var status = "IDLE"

    @JavascriptInterface
    fun isNativeAndroid(): Boolean = true

    @Synchronized
    @JavascriptInterface
    fun beginSpatialWallpaper(intensity: Int, target: String): String {
        if (target !in listOf("home", "lock", "both")) return "ERROR:Este dispositivo no admite la pantalla de cubierta mediante Android."
        if (status == "PROCESSING") return "ERROR:Ya hay una transferencia en curso."
        return try {
            pending?.dir?.deleteRecursively()
            check(root.exists() || root.mkdirs())
            val id = UUID.randomUUID().toString()
            val dir = File(root, id)
            check(dir.mkdir())
            pending = Transfer(id, dir, intensity.coerceIn(0, 100))
            status = "RECEIVING"
            id
        } catch (e: Exception) {
            Log.e(TAG, "No se pudo iniciar la transferencia", e)
            "ERROR:No se pudo crear el archivo del fondo."
        }
    }

    @Synchronized
    @JavascriptInterface
    fun appendSpatialLayer(id: String, layer: String, chunk: String): String {
        val session = pending
        if (session == null || session.id != id || status != "RECEIVING") return "ERROR:Transferencia no iniciada."
        if (layer !in listOf("background", "foreground") || chunk.length > 65536 || chunk.length % 4 != 0) return "ERROR:Fragmento de imagen inválido."
        return try {
            val file = File(session.dir, layer + ".img")
            val bytes = Base64.decode(chunk, Base64.NO_WRAP)
            check(file.length() + bytes.size <= 5L * 1024 * 1024)
            file.appendBytes(bytes)
            "OK"
        } catch (e: Exception) {
            Log.e(TAG, "Error al guardar capa", e)
            "ERROR:No se pudo guardar la imagen."
        }
    }

    @Synchronized
    @JavascriptInterface
    fun finishSpatialWallpaper(id: String): String {
        val session = pending
        if (session == null || session.id != id || status != "RECEIVING") return "ERROR:Transferencia no iniciada."
        status = "PROCESSING"
        worker.execute {
            try {
                for (layer in listOf("background", "foreground")) {
                    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    BitmapFactory.decodeFile(File(session.dir, layer + ".img").absolutePath, opts)
                    check(opts.outWidth in 1..1920 && opts.outHeight in 1..1920) { "Capa inválida: $layer" }
                }
                val pointer = AtomicFile(File(root, "current"))
                val output = pointer.startWrite()
                try {
                    output.write("${session.id}\n${session.intensity}\n".toByteArray(Charsets.UTF_8))
                    pointer.finishWrite(output)
                } catch (e: Exception) {
                    pointer.failWrite(output)
                    throw e
                }
                synchronized(this) { pending = null }
                main.post {
                    try {
                        val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
                            putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                                ComponentName(context, SpatialWallpaperService::class.java))
                        }
                        context.startActivity(intent)
                        status = "OPENED"
                    } catch (e: Exception) {
                        Log.e(TAG, "No se pudo abrir selector de Android", e)
                        status = "ERROR:Android no pudo abrir el selector de fondos animados."
                    }
                }
            } catch (e: Exception) {
                Log.e(TAG, "No se pudo preparar el fondo", e)
                synchronized(this) {
                    pending = null
                    session.dir.deleteRecursively()
                    status = "ERROR:No se pudo preparar la imagen del fondo."
                }
            }
        }
        return "PROCESSING"
    }

    @JavascriptInterface
    fun getSpatialWallpaperStatus(): String = status

    @Synchronized
    @JavascriptInterface
    fun cancelSpatialWallpaper(id: String) {
        val session = pending ?: return
        if (session.id == id && status == "RECEIVING") {
            session.dir.deleteRecursively()
            pending = null
            status = "IDLE"
        }
    }

    companion object { private const val TAG = "SpatialWallpaperBridge" }
}
