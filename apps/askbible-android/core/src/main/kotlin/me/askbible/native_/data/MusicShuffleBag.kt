package me.askbible.native_.data

import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.floor
import kotlin.random.Random

data class MusicShuffleAlbumBag(
    val order: List<String>,
    val cursor: Int,
    val lastPlayedId: String? = null,
)

data class MusicShuffleBagState(
    val v: Int = 1,
    val albums: MutableMap<String, MusicShuffleAlbumBag> = linkedMapOf(),
) {
    fun encode(): String {
        val albumsObj = JSONObject()
        for ((album, bag) in albums) {
            val arr = JSONArray()
            for (id in bag.order) arr.put(id)
            val entryObj = JSONObject()
                .put("order", arr)
                .put("cursor", bag.cursor)
            if (!bag.lastPlayedId.isNullOrEmpty()) {
                entryObj.put("lastPlayedId", bag.lastPlayedId)
            }
            albumsObj.put(album, entryObj)
        }
        return JSONObject()
            .put("v", v)
            .put("albums", albumsObj)
            .toString()
    }

    companion object {
        const val STORAGE_KEY = "askbible.music.shuffle-bag.v1"

        fun decode(raw: String?): MusicShuffleBagState {
            if (raw.isNullOrBlank()) return MusicShuffleBagState()
            return try {
                val root = JSONObject(raw)
                if (root.optInt("v", 0) != 1) return MusicShuffleBagState()
                val albumsObj = root.optJSONObject("albums") ?: return MusicShuffleBagState()
                val albums = linkedMapOf<String, MusicShuffleAlbumBag>()
                val keys = albumsObj.keys()
                while (keys.hasNext()) {
                    val album = keys.next()
                    val obj = albumsObj.optJSONObject(album) ?: continue
                    val arr = obj.optJSONArray("order") ?: continue
                    val order = ArrayList<String>(arr.length())
                    for (i in 0 until arr.length()) {
                        val id = arr.optString(i, "").trim()
                        if (id.isNotEmpty()) order.add(id)
                    }
                    val cursor = obj.optInt("cursor", -1)
                    val last = obj.optString("lastPlayedId", "").trim().takeIf { it.isNotEmpty() }
                    albums[album] = MusicShuffleAlbumBag(order = order, cursor = cursor, lastPlayedId = last)
                }
                MusicShuffleBagState(v = 1, albums = albums)
            } catch (_: Exception) {
                MusicShuffleBagState()
            }
        }
    }
}

object MusicShuffleBag {
    data class StepResult(
        val trackId: String?,
        val entry: MusicShuffleAlbumBag,
    )

    private fun cleanIds(trackIds: List<String>): List<String> {
        val seen = HashSet<String>()
        val out = ArrayList<String>(trackIds.size)
        for (raw in trackIds) {
            val id = raw.trim()
            if (id.isEmpty() || !seen.add(id)) continue
            out.add(id)
        }
        return out
    }

    private fun fisherYates(items: List<String>, rng: () -> Double): MutableList<String> {
        val arr = items.toMutableList()
        for (i in arr.size - 1 downTo 1) {
            val r = rng().coerceIn(0.0, 0.999999999)
            val j = floor(r * (i + 1)).toInt()
            val tmp = arr[i]
            arr[i] = arr[j]
            arr[j] = tmp
        }
        return arr
    }

    private fun shuffleAvoidingFirst(
        items: List<String>,
        avoidFirstId: String?,
        rng: () -> Double,
    ): List<String> {
        val arr = fisherYates(items, rng)
        if (arr.size >= 2 && !avoidFirstId.isNullOrEmpty() && arr[0] == avoidFirstId) {
            val r = rng().coerceIn(0.0, 0.999999999)
            val swapIdx = 1 + floor(r * (arr.size - 1)).toInt()
            val tmp = arr[0]
            arr[0] = arr[swapIdx]
            arr[swapIdx] = tmp
        }
        return arr
    }

    fun reconcile(
        trackIds: List<String>,
        entry: MusicShuffleAlbumBag?,
        rng: () -> Double = { Random.nextDouble() },
    ): MusicShuffleAlbumBag {
        val validIds = cleanIds(trackIds)
        if (validIds.isEmpty()) {
            return MusicShuffleAlbumBag(order = emptyList(), cursor = -1, lastPlayedId = entry?.lastPlayedId)
        }
        val validSet = validIds.toHashSet()
        val rawOrder = entry?.order ?: emptyList()
        val origCursor = entry?.cursor ?: -1
        val seenInOrder = HashSet<String>()
        val keptOrder = ArrayList<String>(validIds.size)
        var nextCursor = origCursor

        for (i in rawOrder.indices) {
            val id = rawOrder[i].trim()
            if (id.isEmpty() || id !in validSet || !seenInOrder.add(id)) {
                if (i <= origCursor) nextCursor -= 1
                continue
            }
            keptOrder.add(id)
        }

        if (keptOrder.isEmpty()) {
            val order = shuffleAvoidingFirst(validIds, entry?.lastPlayedId, rng)
            return MusicShuffleAlbumBag(order = order, cursor = -1, lastPlayedId = entry?.lastPlayedId)
        }

        val clampedCursor = nextCursor.coerceIn(-1, keptOrder.size - 1)
        for (id in validIds) {
            if (id in seenInOrder) continue
            val minInsert = (clampedCursor + 1).coerceIn(0, keptOrder.size)
            val span = keptOrder.size - minInsert + 1
            val r = rng().coerceIn(0.0, 0.999999999)
            val insertAt = minInsert + floor(r * span).toInt()
            keptOrder.add(insertAt, id)
        }

        return MusicShuffleAlbumBag(order = keptOrder, cursor = clampedCursor, lastPlayedId = entry?.lastPlayedId)
    }

    fun advance(
        trackIds: List<String>,
        entry: MusicShuffleAlbumBag?,
        wrap: Boolean,
        rng: () -> Double = { Random.nextDouble() },
    ): StepResult {
        val bag = reconcile(trackIds, entry, rng)
        if (bag.order.isEmpty()) return StepResult(null, bag)
        val nextCursor = bag.cursor + 1
        if (nextCursor < bag.order.size) {
            val id = bag.order[nextCursor]
            return StepResult(id, MusicShuffleAlbumBag(bag.order, nextCursor, id))
        }
        if (!wrap) return StepResult(null, bag)
        if (bag.order.size == 1) {
            val id = bag.order[0]
            return StepResult(id, MusicShuffleAlbumBag(bag.order, 0, id))
        }
        val avoidFirst = bag.lastPlayedId ?: bag.order.last()
        val newOrder = shuffleAvoidingFirst(bag.order, avoidFirst, rng)
        val id = newOrder[0]
        return StepResult(id, MusicShuffleAlbumBag(newOrder, 0, id))
    }

    fun retreat(
        trackIds: List<String>,
        entry: MusicShuffleAlbumBag?,
        rng: () -> Double = { Random.nextDouble() },
    ): StepResult {
        val bag = reconcile(trackIds, entry, rng)
        if (bag.order.isEmpty()) return StepResult(null, bag)
        val prevCursor = if (bag.cursor > 0) bag.cursor - 1 else bag.order.size - 1
        val id = bag.order[prevCursor]
        return StepResult(id, MusicShuffleAlbumBag(bag.order, prevCursor, id))
    }

    fun syncSelected(
        trackIds: List<String>,
        entry: MusicShuffleAlbumBag?,
        selectedId: String,
        rng: () -> Double = { Random.nextDouble() },
    ): MusicShuffleAlbumBag {
        val bag = reconcile(trackIds, entry, rng)
        val cleanSelected = selectedId.trim()
        if (cleanSelected.isEmpty()) return bag
        val pos = bag.order.indexOf(cleanSelected)
        if (pos < 0) return bag
        return MusicShuffleAlbumBag(bag.order, pos, cleanSelected)
    }

    fun peekNext(trackIds: List<String>, entry: MusicShuffleAlbumBag?): String? {
        if (entry == null) return null
        val validSet = cleanIds(trackIds).toHashSet()
        val nextCursor = entry.cursor + 1
        if (nextCursor < 0 || nextCursor >= entry.order.size) return null
        val nextId = entry.order[nextCursor].trim()
        return if (nextId in validSet) nextId else null
    }
}
