import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isSelahOnlineEditorSurfaceAllowed } from "@/lib/selah-online-editor-surface";
import { isBackupEntryHost } from "@/lib/auth/public-auth-origin";

function isPrivilegedEditorPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/studio" ||
    pathname.startsWith("/studio/") ||
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/studio") ||
    pathname.startsWith("/api/ai")
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPrivilegedEditorPath(pathname) && !isSelahOnlineEditorSurfaceAllowed()) {
    return new NextResponse(null, { status: 404 });
  }

  // 兼容将根域名 https://askbible.me 直接填为自定义连接器地址的 MCP 客户端（POST JSON-RPC 转发至 /mcp）
  if (
    pathname === "/" &&
    request.method === "POST" &&
    !request.headers.has("next-action") &&
    (request.headers.get("content-type") || "").toLowerCase().includes("application/json")
  ) {
    const mcpUrl = request.nextUrl.clone();
    mcpUrl.pathname = "/mcp";
    return NextResponse.rewrite(mcpUrl);
  }

  // AI Agent Markdown 内容协商：支持 /read/PSA/23.md 或 Accept: text/markdown
  const mdSuffixMatch = pathname.match(/^\/read\/([A-Za-z0-9]+)\/(\d+)\.md$/);
  const acceptHeader = (request.headers.get("accept") || "").toLowerCase();
  const wantsMarkdown = acceptHeader.includes("text/markdown") && !acceptHeader.includes("text/html");
  const readChapterMatch = !mdSuffixMatch && wantsMarkdown ? pathname.match(/^\/read\/([A-Za-z0-9]+)\/(\d+)$/) : null;
  const matchedChapter = mdSuffixMatch || readChapterMatch;
  if (matchedChapter && (request.method === "GET" || request.method === "HEAD")) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = "/api/read/markdown";
    rewriteUrl.searchParams.set("bookId", matchedChapter[1]);
    rewriteUrl.searchParams.set("chapter", matchedChapter[2]);
    return NextResponse.rewrite(rewriteUrl);
  }

  const response = NextResponse.next();
  if (isBackupEntryHost(request.headers.get("host"))) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/health|api/sync|api/mcp|mcp|health|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|mp3|mp4|webm|json|css|js)).*)",
    "/admin/:path*",
    "/studio/:path*",
    "/api/admin/:path*",
    "/api/studio/:path*",
    "/api/ai/:path*",
  ],
};
