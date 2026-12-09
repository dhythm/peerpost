import store from '../../../../lib/store';
import { handle, withRequestUser } from '../../../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handle(() =>
    withRequestUser(request, async () => {
      const { id } = await params;
      return store.deleteFeedback(id);
    }),
  );
}
