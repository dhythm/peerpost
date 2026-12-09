import store from '../../../lib/store';
import { handle, readJson, withRequestUser } from '../../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  return handle(() => withRequestUser(request, store.bonusSummary));
}

export function POST(request: Request) {
  return handle(() =>
    withRequestUser(request, async () => {
      const body = await readJson(request);
      return store.createBonus(body);
    }),
  );
}
