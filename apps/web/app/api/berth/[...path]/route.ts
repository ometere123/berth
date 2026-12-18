import { NextRequest, NextResponse } from 'next/server';

const allowedMethods = ['GET', 'POST', 'PUT', 'OPTIONS'] as const;

async function forward(request: NextRequest) {
  const backend = process.env.BERTH_CONTROL_ORIGIN;
  const webOrigin = process.env.BERTH_WEB_ORIGIN;
  if (!backend || !webOrigin) return NextResponse.json({ error: 'BERTH API is not configured' }, { status: 503 });
  const origin = request.headers.get('origin');
  if (origin && origin !== webOrigin) return NextResponse.json({ error: 'origin denied' }, { status: 403 });
  if (request.method !== 'GET' && origin !== webOrigin) return NextResponse.json({ error: 'origin denied' }, { status: 403 });
  const source = new URL(request.url);
  const rest = source.pathname.slice('/api/berth'.length);
  if (!rest.startsWith('/api/v1/') || rest.includes('..')) return NextResponse.json({ error: 'route denied' }, { status: 404 });
  const target = new URL(rest + source.search, backend);
  const headers = new Headers();
  for (const name of ['content-type', 'cookie', 'idempotency-key', 'x-berth-csrf']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (origin) headers.set('origin', webOrigin);
  let body: ArrayBuffer | undefined;
  if (request.method !== 'GET' && request.method !== 'OPTIONS') {
    body = await request.arrayBuffer();
    if (body.byteLength > 32_768) return NextResponse.json({ error: 'request body too large' }, { status: 413 });
  }
  let upstream: Response;
  try {
    upstream = await fetch(target, { method: request.method, headers, body, cache: 'no-store', signal: AbortSignal.timeout(130_000) });
  } catch {
    return NextResponse.json({ error: 'Control plane is temporarily unreachable' }, { status: 502 });
  }
  // An unauthenticated session check is the expected public sign-in state.
  // Keep the browser console and client state clean without weakening any
  // protected API route's 401 response.
  if (request.method === 'GET' && rest === '/api/v1/session' && upstream.status === 401) {
    return NextResponse.json({ data: null }, { status: 200, headers: { 'cache-control': 'no-store' } });
  }
  const response = new NextResponse(upstream.body, { status: upstream.status });
  for (const name of ['content-type', 'cache-control', 'retry-after']) {
    const value = upstream.headers.get(name);
    if (value) response.headers.set(name, value);
  }
  for (const value of upstream.headers.getSetCookie()) response.headers.append('set-cookie', value);
  return response;
}

export async function GET(request: NextRequest) { return forward(request); }
export async function POST(request: NextRequest) { return forward(request); }
export async function PUT(request: NextRequest) { return forward(request); }
export async function OPTIONS(request: NextRequest) {
  if (!allowedMethods.includes(request.method as (typeof allowedMethods)[number])) return NextResponse.json({ error: 'method denied' }, { status: 405 });
  return new NextResponse(null, { status: 204, headers: { 'allow': 'GET, POST, OPTIONS' } });
}
