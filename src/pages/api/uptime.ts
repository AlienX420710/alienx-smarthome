import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { uptimeResponse } from '../../uptime';

export const prerender = false;
export const GET: APIRoute = async ({ request }) =>
  uptimeResponse(env.UPTIME, request, await caches.open('uptime'));
export const ALL: APIRoute = () =>
  new Response(null, {
    status: 405,
    headers: { Allow: 'GET', 'Cache-Control': 'no-store' },
  });
