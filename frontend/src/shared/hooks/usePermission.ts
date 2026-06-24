import { useAuth } from './useAuth';

export function usePermission(code: string): boolean {
  const { permissions } = useAuth();
  return permissions.includes(code);
}
