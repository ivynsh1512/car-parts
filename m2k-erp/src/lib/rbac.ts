import { NextResponse } from 'next/server';
import { getSessionUser, SessionUser } from './auth';

export type PermissionKey =
  | 'view_financials'
  | 'view_cost'
  | 'create_sales'
  | 'edit_invoices'
  | 'approve_orders'
  | 'manage_picking'
  | 'manage_parts'
  | 'manage_stock'
  | 'approve_adjustments'
  | 'manage_purchase'
  | 'manage_customers'
  | 'manage_accounts'
  | 'manage_gst'
  | 'lock_books'
  | 'manage_admin';

export function hasPerm(user: SessionUser, perm: PermissionKey): boolean {
  if (user.roleName === 'Admin') return true;
  return Boolean(user.permissions[perm]);
}

export async function requireAuth(
  perm?: PermissionKey
): Promise<{ user: SessionUser } | { error: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
    };
  }
  if (perm && !hasPerm(user, perm)) {
    return {
      error: NextResponse.json(
        { error: `Forbidden: requires ${perm} permission` },
        { status: 403 }
      ),
    };
  }
  return { user };
}
