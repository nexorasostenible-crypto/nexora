import { NextResponse } from 'next/server';

export function proxy(request) {
  // This prototype can only be opened on its protected preview deployments.
  if (process.env.VERCEL_ENV === 'production') {
    return new NextResponse('NEXORA se encuentra en vista previa privada.', {
      status: 404,
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }
  if (/^\/(portal|hotel-bahia-circular)(\/|$)/.test(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL('/', request.url));
  }
  return NextResponse.next();
}
