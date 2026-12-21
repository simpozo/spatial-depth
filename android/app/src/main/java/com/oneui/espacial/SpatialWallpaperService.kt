package com.oneui.espacial

import android.service.wallpaper.WallpaperService
import android.view.SurfaceHolder
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.view.Surface
import kotlin.math.max
import kotlin.math.min

/** Live wallpaper renderer: Android keeps this service alive while the wallpaper is visible. */
class SpatialWallpaperService : WallpaperService() {
    override fun onCreateEngine(): Engine = SpatialEngine()

    inner class SpatialEngine : Engine(), SensorEventListener {
        private val sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        private val rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        private var background: Bitmap? = null
        private var foreground: Bitmap? = null
        private var visible = false
        private var surfaceWidth = 1
        private var surfaceHeight = 1
        private var tiltX = 0f
        private var tiltY = 0f
        private var targetX = 0f
        private var targetY = 0f
        private var intensity = 75f
        private var framePending = false

        init { loadLayers() }

        private fun loadLayers() {
            val dir = java.io.File(filesDir, "live_wallpaper")
            background = BitmapFactory.decodeFile(java.io.File(dir, "background.png").absolutePath)
            foreground = BitmapFactory.decodeFile(java.io.File(dir, "foreground.png").absolutePath)
            intensity = getSharedPreferences("spatial_wallpaper", Context.MODE_PRIVATE).getInt("intensity", 75).toFloat()
        }

        override fun onVisibilityChanged(isVisible: Boolean) {
            visible = isVisible
            if (visible) {
                rotationSensor?.let { sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME) }
                drawFrame()
            } else {
                sensorManager.unregisterListener(this)
                framePending = false
            }
        }

        override fun onSurfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
            super.onSurfaceChanged(holder, format, width, height)
            surfaceWidth = max(1, width); surfaceHeight = max(1, height)
            drawFrame()
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            visible = false
            sensorManager.unregisterListener(this)
            super.onSurfaceDestroyed(holder)
        }

        override fun onSensorChanged(event: SensorEvent) {
            if (event.sensor.type != Sensor.TYPE_ROTATION_VECTOR) return
            val rotation = FloatArray(9)
            val orientation = FloatArray(3)
            SensorManager.getRotationMatrixFromVector(rotation, event.values)
            val remapped = FloatArray(9)
            SensorManager.remapCoordinateSystem(rotation, SensorManager.AXIS_X, SensorManager.AXIS_Z, remapped)
            SensorManager.getOrientation(remapped, orientation)
            val rawX = (orientation[2] / 0.48f).coerceIn(-1f, 1f)
            val rawY = (orientation[1] / 0.48f).coerceIn(-1f, 1f)
            targetX = rawX
            targetY = rawY
            if (visible && !framePending) drawFrame()
        }

        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

        private fun drawFrame() {
            if (!visible && surfaceWidth <= 1) return
            val holder = surfaceHolder
            var canvas: Canvas? = null
            try {
                canvas = holder.lockCanvas()
                if (canvas != null) {
                    val w = canvas.width.toFloat(); val h = canvas.height.toFloat()
                    canvas.drawColor(android.graphics.Color.BLACK)
                    val bg = background
                    val fg = foreground
                    // Smooth sensor noise while keeping rendering event-driven for battery efficiency.
                    tiltX += (targetX - tiltX) * .35f
                    tiltY += (targetY - tiltY) * .35f
                    if (bg != null) drawLayer(canvas, bg, w, h, tiltX * w * .028f * intensity / 75f, tiltY * h * .022f * intensity / 75f, 1.09f)
                    if (fg != null) drawLayer(canvas, fg, w, h, -tiltX * w * .052f * intensity / 75f, -tiltY * h * .040f * intensity / 75f, 1.13f)
                }
            } catch (_: Exception) {
            } finally {
                if (canvas != null) try { holder.unlockCanvasAndPost(canvas) } catch (_: Exception) { }
            }
        }

        private fun drawLayer(canvas: Canvas, bitmap: Bitmap, w: Float, h: Float, dx: Float, dy: Float, scale: Float) {
            val fit = max(w / bitmap.width, h / bitmap.height) * scale
            val dw = bitmap.width * fit; val dh = bitmap.height * fit
            val left = (w - dw) / 2f + dx
            val top = (h - dh) / 2f + dy
            canvas.drawBitmap(bitmap, null, RectF(left, top, left + dw, top + dh), paint)
        }

        override fun onDestroy() {
            sensorManager.unregisterListener(this)
            background?.recycle(); foreground?.recycle()
            super.onDestroy()
        }
    }
}
