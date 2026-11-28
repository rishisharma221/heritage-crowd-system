import { handle } from '../../../lib/store';
export const dynamic = 'force-dynamic';

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const r = handle('state', { site: sp.get('site'), date: sp.get('date') });
  return Response.json(r.body, { status: r.code });
}
