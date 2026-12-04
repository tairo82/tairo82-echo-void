import { NextResponse, type NextRequest } from "next/server";

/**
 * Быстрый «первый рубеж»: без cookie сессии закрытые разделы сразу перенаправляют на вход.
 * Это НЕ заменяет серверную проверку прав — каждая страница и каждое действие
 * дополнительно проверяют сессию и разрешения в БД.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has("ev_session") || request.cookies.has("__Host-ev_session");
  if (!hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*"],
};
