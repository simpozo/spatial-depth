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
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.util.AtomicFile
import android.util.Log
import java.io.File
import kotlin.math.max
import kotlin.math.abs

/** Draws only on a dedicated render thread, never from Android's UI thread. */
class SpatialWallpaperService : WallpaperService() {
    override fun onCreateEngine(): Engine = SpatialEngine()

    inner class SpatialEngine : Engine(), SensorEventListener {
        private val worker = HandlerThread("SpatialWallpaperRenderer").apply { start() }
        private val handler = Handler(worker.looper)
        private val sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        private val rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR)
            ?: sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        private var background: Bitmap? = null
        private var foreground: Bitmap? = null
        private var loadedId: String? = null
        @Volatile private var visible = false
        @Volatile private var surfaceReady = false
        @Volatile private var stopped = false
        @Volatile private var holderRef: SurfaceHolder? = null
        private var tiltX = 0f
        private var tiltY = 0f
        private var targetX = 0f
        private var targetY = 0f
        private var centerX: Float? = null
        private var centerY: Float? = null
        private var intensity = 75f
        private var lastFrame = 0L
        private val rotation = FloatArray(9)
        private val remapped = FloatArray(9)
        private val orientation = FloatArray(3)
        private var framePending = false
        private val frame = Runnable { framePending = false; renderFrame() }

        private fun loadLayers() {
            val root = File(filesDir, "live_wallpaper")
            try {
                val lines = AtomicFile(File(root, "current")).openRead().bufferedReader().use { it.readLines() }
                val id = lines.first()
                if (id == loadedId) return
                val dir = File(root, id)
                val bg = BitmapFactory.decodeFile(File(dir, "background.img").absolutePath)
                    ?: error("Missing background")
                val fg = BitmapFactory.decodeFile(File(dir, "foreground.img").absolutePath)
                background?.recycle()
                foreground?.recycle()
                background = bg
                foreground = fg
                intensity = lines.getOrNull(1)?.toFloatOrNull()?.coerceIn(0f, 100f) ?: 75f
                loadedId = id
            } catch (e: Exception) {
                Log.w(TAG, "No se pudo leer escena; se conserva la última imagen válida", e)

            }
        }

        override fun onVisibilityChanged(isVisible: Boolean) {
            visible = isVisible
            handler.post {
                sensorManager.unregisterListener(this)
                handler.removeCallbacks(frame)
                framePending = false
                if (isVisible && !stopped) {
                    loadLayers()
                    centerX = null
                    centerY = null
                    rotationSensor?.let {
                        sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_UI, handler)
                    }
                    scheduleFrame()
                }
            }
        }

        override fun onSurfaceCreated(holder: SurfaceHolder) {
            super.onSurfaceCreated(holder)
            holderRef = holder
            surfaceReady = true
            handler.post { loadLayers(); scheduleFrame() }
        }

        override fun onSurfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
            super.onSurfaceChanged(holder, format, width, height)
            holderRef = holder
            surfaceReady = true
            handler.post { loadLayers(); scheduleFrame() }
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            surfaceReady = false
            holderRef = null
            handler.post { handler.removeCallbacks(frame); framePending = false }
            super.onSurfaceDestroyed(holder)
        }

        override fun onSensorChanged(event: SensorEvent) {
            if (!visible || !surfaceReady || stopped) return
            SensorManager.getRotationMatrixFromVector(rotation, event.values)
            SensorManager.remapCoordinateSystem(rotation, SensorManager.AXIS_X, SensorManager.AXIS_Z, remapped)
            SensorManager.getOrientation(remapped, orientation)
            val x = orientation[2]
            val y = orientation[1]
            if (centerX == null) centerX = x
            if (centerY == null) centerY = y
            targetX = ((x - (centerX ?: x)) / 0.48f).coerceIn(-1f, 1f)
            targetY = ((y - (centerY ?: y)) / 0.48f).coerceIn(-1f, 1f)
            scheduleFrame()
        }

        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

        private fun scheduleFrame() {
            if (stopped || !surfaceReady || framePending) return
            framePending = true
            handler.postDelayed(frame, max(0L, 34L - (SystemClock.uptimeMillis() - lastFrame)))
        }

        private fun renderFrame() {
            val holder = holderRef ?: return
            if (!surfaceReady || stopped || !holder.surface.isValid) return
            var canvas: Canvas? = null
            try {
                canvas = holder.lockCanvas()
                val surfaceCanvas = canvas
                if (surfaceCanvas != null) {
                    val w = surfaceCanvas.width.toFloat()
                    val h = surfaceCanvas.height.toFloat()
                    surfaceCanvas.drawColor(android.graphics.Color.BLACK)
                    tiltX += (targetX - tiltX) * .35f
                    tiltY += (targetY - tiltY) * .35f
                    if (background == null) {
                        val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                            color = android.graphics.Color.WHITE
                            textSize = w / 32
                            textAlign = Paint.Align.CENTER
                        }
                        surfaceCanvas.drawText("No se pudo cargar el fondo elegido", w / 2, h / 2, labelPaint)
                    }
                    val strength = intensity / 75f
                    background?.let { drawLayer(surfaceCanvas, it, w, h, tiltX * w * .028f * strength, tiltY * h * .022f * strength, 1.09f) }
                    foreground?.let { drawLayer(surfaceCanvas, it, w, h, -tiltX * w * .052f * strength, -tiltY * h * .040f * strength, 1.16f) }
                }
            } catch (e: Exception) {
                Log.w(TAG, "No se pudo renderizar cuadro", e)
            } finally {
                if (canvas != null) try { holder.unlockCanvasAndPost(canvas) } catch (e: Exception) { Log.w(TAG, "Surface cerrada", e) }
                lastFrame = SystemClock.uptimeMillis()
            }
            if (visible && (abs(targetX - tiltX) > .002f || abs(targetY - tiltY) > .002f)) scheduleFrame()
        }

        private fun drawLayer(canvas: Canvas, bitmap: Bitmap, w: Float, h: Float, dx: Float, dy: Float, scale: Float) {
            val fit = max(w / bitmap.width, h / bitmap.height) * scale
            val dw = bitmap.width * fit
            val dh = bitmap.height * fit
            val left = (w - dw) / 2f + dx
            val top = (h - dh) / 2f + dy
            canvas.drawBitmap(bitmap, null, RectF(left, top, left + dw, top + dh), paint)
        }

        override fun onDestroy() {
            stopped = true
            visible = false
            surfaceReady = false
            handler.post {
                sensorManager.unregisterListener(this)
                handler.removeCallbacksAndMessages(null)
                background?.recycle()
                foreground?.recycle()
                worker.quitSafely()
            }
            super.onDestroy()
        }
    }

    companion object { private const val TAG = "SpatialWallpaperService" }
}
