package com.oneui.espacial

/** A scene is immutable; both screens may share the same scene without sharing a mutable pointer. */
internal data class SceneRef(val id: String, val intensity: Int)

internal data class SceneSlots(
    val home: SceneRef? = null,
    val lock: SceneRef? = null,
    val preview: SceneRef? = null
) {
    fun withScene(target: String, scene: SceneRef): SceneSlots = when (target) {
        "home" -> copy(home = scene, preview = scene)
        "lock" -> copy(lock = scene, preview = scene)
        "both" -> SceneSlots(scene, scene, scene)
        else -> error("Destino no válido")
    }

    fun sceneFor(isPreview: Boolean, isLock: Boolean): SceneRef? =
        if (isPreview) preview ?: home ?: lock
        else if (isLock) lock ?: home
        else home ?: lock

    fun encode(): String = listOf(home, lock, preview).joinToString("\n", postfix = "\n") {
        it?.let { ref -> "${ref.id} ${ref.intensity}" } ?: "-"
    }

    companion object {
        fun decode(lines: List<String>): SceneSlots {
            fun at(index: Int): SceneRef? {
                val fields = lines.getOrNull(index)?.split(' ') ?: return null
                if (fields.size != 2 || !fields[0].matches(Regex("[a-fA-F0-9-]{36}"))) return null
                return SceneRef(fields[0], fields[1].toIntOrNull()?.coerceIn(0, 100) ?: 75)
            }
            return SceneSlots(at(0), at(1), at(2))
        }

        fun fromLegacy(lines: List<String>): SceneSlots {
            val id = lines.firstOrNull() ?: return SceneSlots()
            if (!id.matches(Regex("[a-fA-F0-9-]{36}"))) return SceneSlots()
            val scene = SceneRef(id, lines.getOrNull(1)?.toIntOrNull()?.coerceIn(0, 100) ?: 75)
            return SceneSlots(scene, scene, scene)
        }
    }
}

/** Explicit system engine flags win. A shared surface follows the actual keyguard state. */
internal fun useLockScene(onlyLock: Boolean, onlyHome: Boolean, homeAlsoLock: Boolean, keyguardShowing: Boolean): Boolean =
    onlyLock || ((!onlyHome || homeAlsoLock) && keyguardShowing)
