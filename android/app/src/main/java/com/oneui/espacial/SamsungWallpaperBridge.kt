package com.oneui.espacial

import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.Build
import android.util.Base64
import android.webkit.JavascriptInterface
import java.io.File
import java.io.FileOutputStream

/**
 * Saves the generated foreground/background layers and opens Android's
 * native live-wallpaper confirmation UI. Android, not the WebView, owns playback.
 */
class SamsungWallpaperBridge(private val context: Context) {
    @JavascriptInterface
    fun isNativeAndroid(): Boolean = true

    @JavascriptInterface
    fun applySpatialWallpaper(backgroundDataUrl: String, foregroundDataUrl: String, intensity: Int, target: String): String {
        return try {
            val bg = decode(backgroundDataUrl) ?: return "ERROR:No se pudo decodificar la capa de fondo."
            val fg = decode(foregroundDataUrl) ?: return "ERROR:No se pudo decodificar la capa del primer plano."
            val folder = File(context.filesDir, "live_wallpaper").apply { mkdirs() }
            saveBitmap(bg, File(folder, "background.png"))
            saveBitmap(fg, File(folder, "foreground.png"))
            context.getSharedPreferences("spatial_wallpaper", Context.MODE_PRIVATE).edit()
                .putInt("intensity", intensity.coerceIn(0, 100))
                .putString("target", target)
                .apply()

            val component = ComponentName(context, SpatialWallpaperService::class.java)
            val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
                putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, component)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            "OPENED"
        } catch (e: Exception) {
            "ERROR:${e.message ?: "No se pudo abrir la configuración del fondo animado."}"
        }
    }

    private fun decode(dataUrl: String) = try {
        val comma = dataUrl.indexOf(',')
        val raw = if (comma >= 0) dataUrl.substring(comma + 1) else dataUrl
        val bytes = Base64.decode(raw, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
    } catch (_: Exception) { null }

    private fun saveBitmap(bitmap: android.graphics.Bitmap, file: File) {
        FileOutputStream(file).use { out ->
            bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, out)
            out.flush()
        }
        bitmap.recycle()
    }
}
