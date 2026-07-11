import * as RadixDropdown from '@radix-ui/react-dropdown-menu';
import { clsx } from 'clsx';
import { ReactNode } from 'react';

export const DropdownMenu = RadixDropdown.Root;
export const DropdownMenuTrigger = RadixDropdown.Trigger;

export function DropdownMenuContent({
  children,
  align = 'start',
  className,
  onClick,
}: {
  children: ReactNode;
  align?: 'start' | 'end' | 'center';
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
}) {
  return (
    <RadixDropdown.Portal>
      <RadixDropdown.Content
        align={align}
        onClick={onClick}
        className={clsx(
          'z-50 min-w-[140px] rounded-md border bg-popover text-popover-foreground p-1 shadow-md animate-in fade-in-0 zoom-in-95',
          className,
        )}
        sideOffset={4}
      >
        {children}
      </RadixDropdown.Content>
    </RadixDropdown.Portal>
  );
}

export function DropdownMenuItem({
  children,
  className,
  onClick,
  asChild,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  asChild?: boolean;
}) {
  return (
    <RadixDropdown.Item
      className={clsx(
        'flex items-center rounded-sm px-2 py-1.5 text-sm cursor-pointer select-none outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground',
        className,
      )}
      onClick={onClick}
      asChild={asChild}
    >
      {children}
    </RadixDropdown.Item>
  );
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return <RadixDropdown.Separator className={clsx('my-1 h-px bg-border', className)} />;
}
