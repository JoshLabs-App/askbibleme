package me.askbible.native_.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class MusicShuffleBagTest {
    private fun seqRng(values: DoubleArray): () -> Double {
        var i = 0
        return {
            val v = values[i % values.size]
            i += 1
            v
        }
    }

    @Test
    fun playsEveryTrackOncePerRoundBeforeReshuffling() {
        val ids = listOf("a", "b", "c", "d", "e")
        var bag: MusicShuffleAlbumBag? = null
        val rng = seqRng(doubleArrayOf(0.13, 0.71, 0.37, 0.91, 0.52, 0.05))
        val round1 = ArrayList<String>()
        repeat(ids.size) {
            val res = MusicShuffleBag.advance(ids, bag, wrap = true, rng = rng)
            bag = res.entry
            assertNotNull(res.trackId)
            round1.add(res.trackId!!)
        }
        assertEquals(ids.size, round1.toSet().size)
        assertEquals(ids.sorted(), round1.sorted())
    }

    @Test
    fun neverRepeatsLastTrackImmediatelyWhenWrapping() {
        val ids = listOf("a", "b", "c")
        val bag = MusicShuffleAlbumBag(order = listOf("a", "b", "c"), cursor = 2, lastPlayedId = "c")
        val r0 = MusicShuffleBag.advance(ids, bag, wrap = true, rng = { 0.0 })
        assertNotEquals("c", r0.trackId)
        val r1 = MusicShuffleBag.advance(ids, bag, wrap = true, rng = { 0.99 })
        assertNotEquals("c", r1.trackId)
    }

    @Test
    fun returnsNullAtBagEndWhenWrapIsFalse() {
        val ids = listOf("a", "b")
        val bag = MusicShuffleAlbumBag(order = listOf("a", "b"), cursor = 1, lastPlayedId = "b")
        val res = MusicShuffleBag.advance(ids, bag, wrap = false)
        assertNull(res.trackId)
        assertEquals(1, res.entry.cursor)
    }

    @Test
    fun retreatsPreciselyAndWrapsAtHead() {
        val ids = listOf("a", "b", "c")
        val bag = MusicShuffleAlbumBag(order = listOf("b", "c", "a"), cursor = 2, lastPlayedId = "a")
        val r1 = MusicShuffleBag.retreat(ids, bag)
        assertEquals("c", r1.trackId)
        assertEquals(1, r1.entry.cursor)
        val r2 = MusicShuffleBag.retreat(ids, r1.entry)
        assertEquals("b", r2.trackId)
        assertEquals(0, r2.entry.cursor)
        val r3 = MusicShuffleBag.retreat(ids, r2.entry)
        assertEquals("a", r3.trackId)
        assertEquals(2, r3.entry.cursor)
    }

    @Test
    fun syncSelectedUpdatesCursorAndNextOrder() {
        val ids = listOf("a", "b", "c", "d")
        val bag = MusicShuffleAlbumBag(order = listOf("d", "a", "c", "b"), cursor = 0, lastPlayedId = "d")
        val synced = MusicShuffleBag.syncSelected(ids, bag, "c")
        assertEquals(2, synced.cursor)
        assertEquals("c", synced.lastPlayedId)
        val next = MusicShuffleBag.advance(ids, synced, wrap = true)
        assertEquals("b", next.trackId)
    }

    @Test
    fun peekNextIsReadOnlyAndRespectsBagEnd() {
        val ids = listOf("a", "b", "c")
        val bag = MusicShuffleAlbumBag(order = listOf("c", "a", "b"), cursor = 0, lastPlayedId = "c")
        assertEquals("a", MusicShuffleBag.peekNext(ids, bag))
        assertNull(MusicShuffleBag.peekNext(ids, bag.copy(cursor = 2)))
    }

    @Test
    fun reconcilesCatalogAdditionsAndRemovals() {
        val bag = MusicShuffleAlbumBag(order = listOf("a", "b", "c"), cursor = 1, lastPlayedId = "b")
        val reconciled = MusicShuffleBag.reconcile(listOf("b", "c", "d"), bag, rng = { 0.5 })
        assertEquals(0, reconciled.cursor)
        assertEquals("b", reconciled.order[0])
        assertEquals(setOf("b", "c", "d"), reconciled.order.toSet())
    }

    @Test
    fun encodeAndDecodeRoundTrip() {
        val state = MusicShuffleBagState(
            v = 1,
            albums = linkedMapOf(
                "安静" to MusicShuffleAlbumBag(order = listOf("x", "y"), cursor = 1, lastPlayedId = "y"),
            ),
        )
        val decoded = MusicShuffleBagState.decode(state.encode())
        assertEquals(state, decoded)
        assertEquals(MusicShuffleBagState(), MusicShuffleBagState.decode("{broken"))
    }
}
