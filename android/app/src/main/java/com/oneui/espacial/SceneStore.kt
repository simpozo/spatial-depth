package com.oneui.espacial

import android.util.AtomicFile
import java.io.File

internal class SceneStore(private val root: File) {
    private val state = File(root, "scenes")
    // Readers open the stable base file rather than AtomicFile.openRead(), so
    // a renderer in the wallpaper process cannot interfere with a pending write.
    fun read(): SceneSlots = when {
        state.isFile -> SceneSlots.decode(state.readLines())
        else -> SceneSlots.fromLegacy(File(root, "current").takeIf { it.isFile }?.readLines().orEmpty())
    }

    fun revision(): Long = if (state.isFile) state.lastModified() else File(root, "current").lastModified()

    fun write(scenes: SceneSlots) {
        val atomic = AtomicFile(state)
        val output = atomic.startWrite()
        try {
            output.write(scenes.encode().toByteArray(Charsets.UTF_8))
            atomic.finishWrite(output)
        } catch (e: Exception) {
            atomic.failWrite(output)
            throw e
        }
    }
}
