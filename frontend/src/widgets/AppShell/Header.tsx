import { LogOut, ChevronDown, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Avatar from '@radix-ui/react-avatar';
import { ThemeToggle } from '@shared/ui/ThemeToggle';
import { useAuth } from '@shared/hooks/useAuth';
import { BreadcrumbNav } from '@shared/ui/BreadcrumbNav';
import { NotificationBell } from '@features/notification/NotificationBell';

interface HeaderProps {
  breadcrumbs?: Array<{ label: string; href?: string }>;
}

export function Header({ breadcrumbs }: HeaderProps) {
  const { user, logout } = useAuth();

  const initials = user
    ? `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase()
    : '?';

  return (
    <header className="h-14 border-b bg-card flex items-center px-6 gap-4 shrink-0">
      <div className="flex-1">
        {breadcrumbs && <BreadcrumbNav items={breadcrumbs} />}
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <NotificationBell />

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent transition-colors outline-none">
              <Avatar.Root className="h-7 w-7 rounded-full overflow-hidden">
                <Avatar.Image src={user?.avatarFileId ?? undefined} alt={user?.displayName ?? ''} />
                <Avatar.Fallback className="flex h-full w-full items-center justify-center bg-primary text-primary-foreground text-xs font-medium">
                  {initials}
                </Avatar.Fallback>
              </Avatar.Root>
              <span className="hidden sm:block text-sm font-medium">
                {user?.firstName ?? 'User'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className="z-50 min-w-48 rounded-md border bg-popover shadow-md p-1"
              align="end"
            >
              <div className="px-3 py-2 border-b mb-1">
                <p className="text-sm font-medium">{user?.displayName ?? user?.email}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
              </div>
              <DropdownMenu.Item asChild>
                <Link
                  to="/profile"
                  className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm cursor-pointer hover:bg-accent outline-none"
                >
                  <User className="h-4 w-4" />
                  Profile
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="h-px bg-border my-1" />
              <DropdownMenu.Item
                className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm text-destructive cursor-pointer hover:bg-accent outline-none"
                onSelect={() => logout()}
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
