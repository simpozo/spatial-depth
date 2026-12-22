package com.oneui.espacial

import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import android.widget.Toast
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors

/** Bounded, chunked transfer: never pass two full base64 images in one WebView call. */
class SamsungWallpaperBridge(private val context: Context) {
    private data class Transfer(val id: String, val dir: File, val intensity: Int, val target: String)
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val root = File(context.filesDir, "live_wallpaper")
    private val sceneStore = SceneStore(root)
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
            pending = Transfer(id, dir, intensity.coerceIn(0, 100), target)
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
            var saved = false
            try {
                for (layer in listOf("background", "foreground")) {
                    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    BitmapFactory.decodeFile(File(session.dir, layer + ".img").absolutePath, opts)
                    check(opts.outWidth in 1..1920 && opts.outHeight in 1..1920) { "Capa inválida: $layer" }
                }
                val old = sceneStore.read()
                val next = old.withScene(session.target, SceneRef(session.id, session.intensity))
                sceneStore.write(next)
                saved = true
                synchronized(this) { pending = null }
                main.post {
                    try {
                        // When our live wallpaper is already installed for the requested
                        // screen, do not re-run Samsung's picker: it may set both again.
                        if (isActiveFor(session.target)) {
                            status = "APPLIED"
                        } else {
                            val destination = when (session.target) {
                                "home" -> "Inicio"
                                "lock" -> "Bloqueo"
                                else -> "Ambos"
                            }
                            Toast.makeText(context,
                                "Activá el fondo espacial en Android. Elegiste: $destination.",
                                Toast.LENGTH_LONG).show()
                            val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
                                putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                                    ComponentName(context, SpatialWallpaperService::class.java))
                            }
                            context.startActivity(intent)
                            status = "OPENED"
                        }
                    } catch (e: Exception) {
                        Log.e(TAG, "No se pudo abrir selector de Android", e)
                        status = "ERROR:Android no pudo abrir el selector de fondos animados."
                    }
                }
            } catch (e: Exception) {
                Log.e(TAG, "No se pudo preparar el fondo", e)
                synchronized(this) {
                    pending = null
                    if (!saved) session.dir.deleteRecursively()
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

    private fun isActiveFor(target: String): Boolean {
        val manager = WallpaperManager.getInstance(context)
        val component = ComponentName(context, SpatialWallpaperService::class.java)
        return try {
            val home = if (Build.VERSION.SDK_INT >= 34) {
                manager.getWallpaperInfo(WallpaperManager.FLAG_SYSTEM)?.component == component
            } else {
                manager.wallpaperInfo?.component == component
            }
            // When no dedicated lock wallpaper exists, Android reuses the home wallpaper.
            val lock = if (Build.VERSION.SDK_INT >= 34) {
                manager.getWallpaperInfo(WallpaperManager.FLAG_LOCK)?.component == component ||
                    (home && manager.getWallpaperId(WallpaperManager.FLAG_LOCK) <= 0)
            } else {
                home && manager.getWallpaperId(WallpaperManager.FLAG_LOCK) <= 0
            }
            when (target) {
                "home" -> home
                "lock" -> lock
                "both" -> home && lock
                else -> false
            }
        } catch (e: Exception) {
            Log.w(TAG, "No se pudo consultar el destino del fondo", e)
            false
        }
    }

    companion object { private const val TAG = "SpatialWallpaperBridge" }
}
