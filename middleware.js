import { NextResponse } from "next/server";

// Cheap gate: no session cookie -> send to /login. The API routes still check the session in the database.
export function middleware(req) {
  if (!req.cookies.get("dc_session")) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/"] };
