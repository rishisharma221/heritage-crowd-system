import { handle } from '../../../lib/store';
export const dynamic = 'force-dynamic';

export async function GET() {
  const r = handle('sites');
  return Response.json(r.body, { status: r.code });
}
