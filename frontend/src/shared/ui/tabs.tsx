import { createContext, useContext, ReactNode } from 'react';
import { clsx } from 'clsx';

const TabsContext = createContext<{
  value: string;
  onValueChange: (v: string) => void;
}>({ value: '', onValueChange: () => {} });

export function Tabs({
  value,
  onValueChange,
  children,
  className,
}: {
  value: string;
  onValueChange: (v: string) => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={clsx(
        'inline-flex items-center rounded-md bg-gray-100 p-1 gap-1',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  const ctx = useContext(TabsContext);
  const isActive = ctx.value === value;
  return (
    <button
      onClick={() => ctx.onValueChange(value)}
      className={clsx(
        'inline-flex items-center justify-center rounded-sm px-3 py-1 text-sm font-medium transition-all',
        isActive
          ? 'bg-white shadow-sm text-gray-900'
          : 'text-gray-500 hover:text-gray-700',
        className,
      )}
    >
      {children}
    </button>
  );
}
