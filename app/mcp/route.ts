import { buildMcpDiscoveryJson } from "@/lib/ai/askbible-ai-docs.mjs";
import { PRODUCT_ORIGIN } from "@/lib/ai/askbible-ai-catalog.mjs";
import { handleMcpJsonRpc } from "@/lib/ai/askbible-mcp-core.mjs";
import { createWebMcpProvider } from "@/lib/ai/web-mcp-provider";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID, Accept",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
};

function resolveOrigin(request: Request): string {
  const url = new URL(request.url);
  return url.hostname === "localhost" || url.hostname === "127.0.0.1" ? url.origin : PRODUCT_ORIGIN;
}

function extractBearerToken(request: Request): string | null {
  const raw = request.headers.get("authorization") || "";
  const m = raw.match(/^Bearer\s+(.+)$/i);
  return m && m[1].trim() ? m[1].trim() : null;
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function DELETE() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const accept = (request.headers.get("accept") || "").toLowerCase();
  // Streamable HTTP 规范：客户端发送 GET + Accept: text/event-stream 探测独立 SSE 通道时，
  // 若服务端走纯无状态 JSON-RPC POST 响应，须返回 405 Method Not Allowed 供客户端平滑跳过。
  if (accept.includes("text/event-stream") && !accept.includes("text/html") && !accept.includes("application/json")) {
    return new Response(
      JSON.stringify({
        ok: true,
        transport: "Streamable HTTP POST (JSON-RPC 2.0)",
        hint: "Send JSON-RPC 2.0 POST requests to /mcp",
      }),
      {
        status: 405,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Allow: "POST, DELETE, OPTIONS",
          "Cache-Control": "no-store",
          ...CORS_HEADERS,
        },
      },
    );
  }

  return new Response(JSON.stringify(buildMcpDiscoveryJson(resolveOrigin(request)), null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
    },
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }),
      {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
      },
    );
  }

  const origin = resolveOrigin(request);
  const authToken = extractBearerToken(request);
  const provider = createWebMcpProvider();

  if (Array.isArray(body)) {
    const results = (
      await Promise.all(body.map((item) => handleMcpJsonRpc(item, { provider, origin, authToken })))
    ).filter((r) => r !== null);
    if (results.length === 0) return new Response(null, { status: 202, headers: CORS_HEADERS });
    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS_HEADERS },
    });
  }

  const result = await handleMcpJsonRpc(body, { provider, origin, authToken });
  if (result === null) {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS_HEADERS },
  });
}
