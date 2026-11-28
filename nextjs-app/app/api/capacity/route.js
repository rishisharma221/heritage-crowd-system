import { handle } from '../../../lib/store';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const j = await req.json().catch(() => ({}));
  const r = handle('capacity', j);
  return Response.json(r.body, { status: r.code });
}
