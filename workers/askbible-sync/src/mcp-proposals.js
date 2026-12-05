// MCP 提案收件箱路由：/v1/mcp/proposals 与 /v1/mcp/proposals/:id/(approve|reject)（从 index.js 搬出）
import { mergeSyncBlobs } from "./merge.js";
import { authenticate, ensureMcpProposalsTable, randomHex } from "./shared.js";

// 命中返回 Response，未命中返回 null（index.js 继续往下分发）
export async function handleMcpProposalRoutes(request, env, url, path, respond) {
  if (path === "/v1/mcp/proposals") {
    const auth = await authenticate(request, env);
    if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
    await ensureMcpProposalsTable(env);
    const uid = auth.userRow.id;

    if (request.method === "GET") {
      const statusFilter = url.searchParams.get("status") || "pending";
      const rows =
        statusFilter === "all"
          ? await env.DB.prepare(
              "SELECT id, action, payload_json, summary, source_agent, status, created_at, resolved_at FROM mcp_proposals WHERE user_id = ? ORDER BY created_at DESC LIMIT 30"
            )
              .bind(uid)
              .all()
          : await env.DB.prepare(
              "SELECT id, action, payload_json, summary, source_agent, status, created_at, resolved_at FROM mcp_proposals WHERE user_id = ? AND status = ? ORDER BY created_at DESC LIMIT 30"
            )
              .bind(uid, statusFilter)
              .all();

      const proposals = (rows?.results || []).map((r) => ({
        id: r.id,
        action: r.action,
        payload: JSON.parse(r.payload_json || "{}"),
        summary: r.summary,
        sourceAgent: r.source_agent,
        status: r.status,
        createdAt: new Date(Number(r.created_at || Date.now())).toISOString(),
        resolvedAt: r.resolved_at ? new Date(Number(r.resolved_at)).toISOString() : null,
      }));
      return respond({ ok: true, proposals });
    }

    if (request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const action = String(body.action || "").trim();
      const allowed = new Set(["add_bookmark", "switch_reading_plan", "mark_chapter_read"]);
      if (!allowed.has(action)) {
        return respond({ ok: false, code: "invalid_action", error: "不支持的提案动作。" }, 400);
      }
      const payload = body.payload && typeof body.payload === "object" ? body.payload : {};
      const summary = String(body.summary || action).trim().slice(0, 200);
      const sourceAgent = String(body.sourceAgent || "External AI").trim().slice(0, 48);
      const id = crypto.randomUUID();
      const now = Date.now();
      await env.DB.prepare(
        `INSERT INTO mcp_proposals (id, user_id, action, payload_json, summary, source_agent, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
      )
        .bind(id, uid, action, JSON.stringify(payload), summary, sourceAgent, now)
        .run();

      return respond({
        ok: true,
        proposal: {
          id,
          action,
          payload,
          summary,
          sourceAgent,
          status: "pending",
          createdAt: new Date(now).toISOString(),
        },
      });
    }
  }

  const proposalActionMatch = path.match(/^\/v1\/mcp\/proposals\/([a-zA-Z0-9-]+)\/(approve|reject)$/);
  if (request.method === "POST" && proposalActionMatch) {
    const auth = await authenticate(request, env);
    if (!auth) return respond({ ok: false, code: "unauthorized", error: "未登录。" }, 401);
    await ensureMcpProposalsTable(env);
    const uid = auth.userRow.id;
    const [, proposalId, decision] = proposalActionMatch;

    const row = await env.DB.prepare(
      "SELECT id, action, payload_json, summary, source_agent, status FROM mcp_proposals WHERE id = ? AND user_id = ?"
    )
      .bind(proposalId, uid)
      .first();
    if (!row) return respond({ ok: false, code: "not_found", error: "提案不存在。" }, 404);
    if (row.status !== "pending") {
      return respond({ ok: true, status: row.status, alreadyResolved: true });
    }

    const now = Date.now();
    if (decision === "reject") {
      await env.DB.prepare("UPDATE mcp_proposals SET status = 'rejected', resolved_at = ? WHERE id = ? AND user_id = ?")
        .bind(now, proposalId, uid)
        .run();
      return respond({ ok: true, id: proposalId, status: "rejected" });
    }

    // Approve: build minimal sync patch and merge atomically into reading_sync_docs
    const nowIso = new Date(now).toISOString();
    const payload = JSON.parse(row.payload_json || "{}");
    const patchBlobs = {};
    if (row.action === "add_bookmark" && payload.bookId && payload.chapter) {
      const bKey = payload.verse
        ? `${String(payload.bookId).toUpperCase()}:${Number(payload.chapter)}:${Number(payload.verse)}`
        : `${String(payload.bookId).toUpperCase()}:${Number(payload.chapter)}`;
      patchBlobs.bookmarks = {
        updatedAt: nowIso,
        value: {
          [bKey]: {
            bookId: String(payload.bookId).toUpperCase(),
            chapter: Number(payload.chapter),
            ...(payload.verse ? { verse: Number(payload.verse) } : {}),
            ...(payload.note ? { note: String(payload.note).slice(0, 500) } : {}),
            savedAt: now,
            source: "mcp_proposal",
          },
        },
      };
    } else if (row.action === "mark_chapter_read" && payload.bookId && payload.chapter) {
      const cKey = `${String(payload.bookId).toUpperCase()}:${Number(payload.chapter)}`;
      patchBlobs.chapterCompletion = {
        updatedAt: nowIso,
        value: { version: 1, completed: [cKey] },
      };
    } else if (row.action === "switch_reading_plan" && payload.planId) {
      patchBlobs.readingPlanPrefs = {
        updatedAt: nowIso,
        value: {
          version: 1,
          planId: String(payload.planId),
          anchor: "from-today",
          startedOn: nowIso.slice(0, 10),
          chosen: true,
          selectedAt: nowIso,
        },
      };
    }

    const existing = await env.DB.prepare(
      "SELECT schema_version, revision, blobs_json FROM reading_sync_docs WHERE user_id = ?"
    )
      .bind(uid)
      .first();
    const baseBlobs = existing ? JSON.parse(existing.blobs_json || "{}") : {};
    const mergedBlobs = mergeSyncBlobs(baseBlobs, patchBlobs, now);
    const revision = `${now}-${randomHex(4)}`;
    const blobsJson = JSON.stringify(mergedBlobs);

    if (existing) {
      await env.DB.prepare(
        "UPDATE reading_sync_docs SET revision = ?, blobs_json = ?, updated_at = ? WHERE user_id = ?"
      )
        .bind(revision, blobsJson, now, uid)
        .run();
    } else {
      await env.DB.prepare(
        "INSERT INTO reading_sync_docs (user_id, schema_version, revision, blobs_json, updated_at) VALUES (?, 1, ?, ?, ?)"
      )
        .bind(uid, revision, blobsJson, now)
        .run();
    }

    await env.DB.prepare("UPDATE mcp_proposals SET status = 'approved', resolved_at = ? WHERE id = ? AND user_id = ?")
      .bind(now, proposalId, uid)
      .run();

    return respond({ ok: true, id: proposalId, status: "approved", revision });
  }

  return null;
}
