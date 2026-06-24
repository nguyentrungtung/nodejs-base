import { StatusBadge } from '@shared/ui/StatusBadge';
import type { UserStatus } from '@entities/user/user.types';

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return <StatusBadge status={status} />;
}
