import { useAuth } from '@shared/hooks/useAuth';

interface CanProps {
  permission: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function Can({ permission, children, fallback = null }: CanProps) {
  const { permissions } = useAuth();
  return (permissions ?? []).includes(permission) ? <>{children}</> : <>{fallback}</>;
}
