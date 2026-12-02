import { handle } from '@/game/server/service.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
async function route(request, { params }) {
  return handle(request, (await params).path ?? []);
}
export {
  route as GET,
  route as POST,
  route as DELETE,
  route as PUT,
  route as PATCH,
  route as OPTIONS,
};
