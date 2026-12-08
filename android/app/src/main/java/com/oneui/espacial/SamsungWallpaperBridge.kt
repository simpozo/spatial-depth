package com.oneui.espacial

import android.app.WallpaperManager
import android.content.Context
import android.graphics.BitmapFactory
import android.os.Build
import android.util.Base64
import android.webkit.JavascriptInterface

/**
 * Native Android bridge exposed as `window.SamsungWallpaperBridge`.
 * Allows One UI 9.0 Escena Espacial to apply the locally generated wallpaper directly
 * to Lock Screen, Home Screen, Both, or Cover Screen via Android WallpaperManager.
 */
class SamsungWallpaperBridge(private val context: Context) {

    @JavascriptInterface
    fun isNativeAndroid(): Boolean = true

    @JavascriptInterface
    fun applyWallpaper(dataUrl: String, target: String): String {
        return try {
            val commaIndex = dataUrl.indexOf(',')
            val pureBase64 = if (commaIndex >= 0) dataUrl.substring(commaIndex + 1) else dataUrl
            val bytes = Base64.decode(pureBase64, Base64.DEFAULT)
            val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                ?: return "ERROR:No se pudo decodificar la imagen."

            val manager = WallpaperManager.getInstance(context)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                val flags = when (target) {
                    "lock" -> WallpaperManager.FLAG_LOCK
                    "home" -> WallpaperManager.FLAG_SYSTEM
                    "both" -> WallpaperManager.FLAG_LOCK or WallpaperManager.FLAG_SYSTEM
                    "cover" -> WallpaperManager.FLAG_LOCK
                    else -> WallpaperManager.FLAG_LOCK or WallpaperManager.FLAG_SYSTEM
                }
                manager.setBitmap(bitmap, null, true, flags)
            } else {
                manager.setBitmap(bitmap)
            }
            "OK"
        } catch (e: Exception) {
            "ERROR:${e.message ?: "Error al aplicar fondo de pantalla"}"
        }
    }
}
