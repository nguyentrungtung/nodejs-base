import { useState, useRef, useEffect } from 'react';
import { Bell } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  useNotifications,
  useUnreadCount,
  useMarkAsRead,
  useMarkAllAsRead,
} from '@entities/notification/notification.api';
import { useNotificationStream } from '@entities/notification/useNotificationStream';

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return `${Math.floor(h / 24)} ngày trước`;
}

export function NotificationBell() {
  const [isNew, setIsNew] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: unreadCount = 0 } = useUnreadCount();
  const { data: result } = useNotifications(20);
  const notifications = result?.items ?? [];
  const markAsRead = useMarkAsRead();
  const markAllAsRead = useMarkAllAsRead();

  useNotificationStream(() => {
    setIsNew(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setIsNew(false), 4_000);
  });

  useEffect(() => () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); }, []);

  const displayCount = unreadCount > 99 ? '99+' : unreadCount > 0 ? String(unreadCount) : null;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className="relative flex items-center justify-center h-8 w-8 rounded-md hover:bg-accent transition-colors outline-none"
          aria-label="Thông báo"
        >
          <Bell
            className={`h-4 w-4 ${isNew ? 'animate-bounce text-primary' : 'text-muted-foreground'}`}
          />
          {displayCount && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-0.5 text-[10px] font-bold text-destructive-foreground leading-none">
              {displayCount}
            </span>
          )}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 w-80 rounded-lg border bg-popover shadow-lg overflow-hidden"
          align="end"
          sideOffset={8}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <span className="text-sm font-semibold">Thông báo</span>
            {unreadCount > 0 && (
              <button
                onClick={() => markAllAsRead.mutate()}
                disabled={markAllAsRead.isPending}
                className="text-xs text-primary hover:underline disabled:opacity-50"
              >
                Đánh dấu tất cả đã đọc
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                <Bell className="h-8 w-8 mb-2 opacity-30" />
                <p className="text-sm">Không có thông báo</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <DropdownMenu.Item
                  key={notif.id}
                  className={`flex flex-col gap-0.5 px-4 py-3 cursor-pointer outline-none border-b last:border-0 transition-colors ${
                    notif.readAt ? 'hover:bg-accent/50' : 'bg-primary/5 hover:bg-primary/10'
                  }`}
                  onSelect={() => {
                    if (!notif.readAt) markAsRead.mutate(notif.id);
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-sm leading-snug ${!notif.readAt ? 'font-medium' : ''}`}>
                      {notif.title}
                    </span>
                    {!notif.readAt && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{notif.body}</p>
                  <span className="text-[11px] text-muted-foreground/70">{timeAgo(notif.createdAt)}</span>
                </DropdownMenu.Item>
              ))
            )}
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
