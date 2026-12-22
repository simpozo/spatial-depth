package com.oneui.espacial

import org.junit.Assert.*
import org.junit.Test

class SceneSlotsTest {
    private val a = SceneRef("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", 40)
    private val b = SceneRef("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", 90)
    private val c = SceneRef("cccccccc-cccc-cccc-cccc-cccccccccccc", 75)

    @Test fun lockAndHomeUpdatesAreIndependent() {
        val initial = SceneSlots().withScene("both", a)
        val lock = initial.withScene("lock", b)
        assertEquals(a, lock.sceneFor(false, false))
        assertEquals(b, lock.sceneFor(false, true))
        val home = lock.withScene("home", c)
        assertEquals(c, home.sceneFor(false, false))
        assertEquals(b, home.sceneFor(false, true))
        assertEquals(c, home.sceneFor(true, true))
        assertEquals(SceneSlots(a, a, a), home.withScene("both", a))
    }

    @Test fun serializationAndMigrationPreserveBothScenes() {
        val old = SceneSlots.fromLegacy(listOf(a.id, "40"))
        val next = old.withScene("lock", b)
        assertEquals(next, SceneSlots.decode(next.encode().lines()))
        assertEquals(a, next.home)
        assertEquals(b, next.lock)
    }

    @Test fun engineFlagsAndSharedKeyguardSelectExpectedScene() {
        assertTrue(useLockScene(true, false, false, false))
        assertFalse(useLockScene(false, true, false, true))
        assertTrue(useLockScene(false, true, true, true))
        assertTrue(useLockScene(false, false, false, true))
        assertFalse(useLockScene(false, false, false, false))
    }

    @Test fun uninitializedSlotUsesAvailableSceneUntilConfigured() {
        assertEquals(a, SceneSlots().withScene("home", a).sceneFor(false, true))
        assertEquals(b, SceneSlots().withScene("lock", b).sceneFor(false, false))
    }
}
