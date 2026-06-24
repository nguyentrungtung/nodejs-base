import * as RadixLabel from '@radix-ui/react-label';
import { clsx } from 'clsx';
import { ComponentPropsWithoutRef } from 'react';

export function Label({
  children,
  className,
  htmlFor,
  ...props
}: ComponentPropsWithoutRef<typeof RadixLabel.Root>) {
  return (
    <RadixLabel.Root
      htmlFor={htmlFor}
      className={clsx('text-sm font-medium leading-none', className)}
      {...props}
    >
      {children}
    </RadixLabel.Root>
  );
}
