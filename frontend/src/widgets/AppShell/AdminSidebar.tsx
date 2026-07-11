import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, Shield, Settings, ScrollText, Images, ChevronDown, ChevronRight, CalendarDays, Mail, ListChecks, ActivitySquare, Webhook, Plug, BarChart2 } from 'lucide-react';
import { Can } from '@shared/ui/Can';
import { useAuth } from '@shared/hooks/useAuth';
import { usePublicSettings } from '@entities/settings/settings.api';
import { useTranslation } from 'react-i18next';
import { clsx } from 'clsx';

type NavItemType = {
  path?: string;
  label: string;
  icon: any;
  permission?: string | null;
  children?: NavItemType[];
};

const navItems: NavItemType[] = [
  { path: '/', label: 'ui.sidebar.dashboard', icon: LayoutDashboard, permission: null },
  { path: '/reports', label: 'ui.sidebar.reports', icon: BarChart2, permission: 'analytics.view' },
  { path: '/calendar', label: 'ui.sidebar.calendar', icon: CalendarDays, permission: 'event.view.me' },
  { path: '/media', label: 'ui.sidebar.media', icon: Images, permission: 'storage.list' },
  {
    label: 'ui.sidebar.queueMonitor',
    icon: ActivitySquare,
    permission: 'queue.read',
    children: [
      { path: '/admin/queues', label: 'ui.sidebar.queueDashboard', icon: ActivitySquare, permission: 'queue.read' },
      { path: '/admin/scheduled-jobs', label: 'ui.sidebar.scheduledJobs', icon: ListChecks, permission: 'queue.read' },
    ],
  },
  {
    label: 'ui.sidebar.webhooks',
    icon: Webhook,
    permission: 'webhook.view',
    children: [
      { path: '/webhooks', label: 'ui.sidebar.webhookEndpoints', icon: Webhook, permission: 'webhook.view' },
      { path: '/webhook-channels', label: 'ui.sidebar.webhookChannels', icon: Plug, permission: 'webhook.channel.view' },
      { path: '/integrations', label: 'ui.sidebar.integrations', icon: Plug, permission: 'integration.view' },
    ],
  },
  {
    label: 'ui.sidebar.emailTemplates',
    icon: Mail,
    children: [
      { path: '/email-templates', label: 'ui.sidebar.emailTemplateList', icon: Mail, permission: 'email-template.read' },
      { path: '/email-template-categories', label: 'ui.sidebar.emailTemplateCategories', icon: Mail, permission: 'email-template.read' },
    ],
  },
  { 
    label: 'ui.sidebar.settings', 
    icon: Settings,
    children: [
      { path: '/users', label: 'ui.sidebar.users', icon: Users, permission: 'user.view.all' },
      { path: '/roles', label: 'ui.sidebar.roles', icon: Shield, permission: 'role.view' },
      { path: '/audit', label: 'ui.sidebar.audit', icon: ScrollText, permission: 'audit.view' },
      { path: '/settings/system', label: 'ui.sidebar.system', icon: Settings, permission: 'settings.view' },
    ]
  }
];

interface AdminSidebarProps {
  collapsed?: boolean;
  mobileOpen?: boolean;
  setMobileOpen?: (open: boolean) => void;
}

export function AdminSidebar({ collapsed = false, mobileOpen = false, setMobileOpen }: AdminSidebarProps) {
  const { pathname } = useLocation();
  const { permissions } = useAuth();
  const { data: publicSettings } = usePublicSettings();
  const siteName = publicSettings?.['app.name'] || 'MyApp';
  const logoUrl = publicSettings?.['app_logo_url'] || '';
  
  const hasAccess = (item: NavItemType): boolean => {
    if (item.permission) return permissions.includes(item.permission);
    if (item.children) return item.children.some(child => hasAccess(child));
    return true;
  };

  return (
    <aside
      className={clsx(
        'fixed inset-y-0 left-0 z-50 md:relative flex flex-col h-full bg-card border-r transition-transform md:transition-all duration-200',
        collapsed ? 'w-12 hidden md:flex' : 'w-64',
        mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      )}
    >
      {/* Logo */}
      <div className={clsx('flex items-center gap-2 border-b shrink-0', collapsed ? 'h-14 justify-center px-2' : 'h-14 px-4')}>
        {logoUrl && (
          <img src={logoUrl} alt={String(siteName)} className="h-6 w-6 object-contain" />
        )}
        {!collapsed && (
          <span className="font-bold text-xl tracking-tight truncate">{String(siteName)}</span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 space-y-0.5 px-2 overflow-y-auto">
        {navItems.filter(hasAccess).map((item) => (
          <NavItem key={item.path || item.label} item={item} collapsed={collapsed} pathname={pathname} />
        ))}
      </nav>
    </aside>
  );
}

function NavItem({ item, collapsed, pathname, level = 0 }: { item: NavItemType, collapsed: boolean, pathname: string, level?: number }) {
  const { t } = useTranslation();
  const isActive = item.path === '/' 
    ? pathname === '/' 
    : item.path ? (pathname === item.path || pathname.startsWith(item.path + '/')) : false;

  const isChildActive = item.children?.some(child => 
    child.path && (pathname === child.path || pathname.startsWith(child.path + '/'))
  );

  const [expanded, setExpanded] = useState(Boolean(isChildActive));

  if (item.children && item.children.length > 0) {
    return (
      <div className="space-y-0.5">
        <button
          onClick={() => setExpanded(!expanded)}
          className={clsx(
            'w-full flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors outline-none',
            collapsed ? 'justify-center px-2' : '',
            isChildActive && !expanded ? 'text-primary' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
          )}
          title={collapsed ? t(item.label) : undefined}
        >
          <div className="flex items-center gap-3">
            <item.icon className={clsx("shrink-0", level === 0 ? "h-4 w-4" : "h-3.5 w-3.5")} />
            {!collapsed && t(item.label)}
          </div>
          {!collapsed && (
            expanded ? <ChevronDown className="h-4 w-4 opacity-50" /> : <ChevronRight className="h-4 w-4 opacity-50" />
          )}
        </button>
        {expanded && !collapsed && (
          <div className="pl-4 space-y-0.5">
            {item.children.map(child => (
               <NavItem key={child.path} item={child} collapsed={collapsed} pathname={pathname} level={level + 1} />
            ))}
          </div>
        )}
      </div>
    );
  }

  const link = (
    <Link
      to={item.path!}
      className={clsx(
        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors outline-none',
        collapsed ? 'justify-center px-2' : '',
        isActive
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
      )}
      title={collapsed ? t(item.label) : undefined}
    >
      <item.icon className={clsx("shrink-0", level === 0 ? "h-4 w-4" : "h-3.5 w-3.5")} />
      {!collapsed && t(item.label)}
    </Link>
  );

  if (item.permission) {
    return (
      <Can permission={item.permission}>
        {link}
      </Can>
    );
  }
  return link;
}
