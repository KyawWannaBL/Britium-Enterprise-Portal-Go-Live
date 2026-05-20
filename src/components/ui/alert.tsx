// @ts-nocheck
import * as React from 'react';
import { cn } from '@/lib/cn';
const Alert = React.forwardRef<HTMLDivElement,React.HTMLAttributes<HTMLDivElement>&{variant?:'default'|'destructive'}>(({className,variant='default',...p},r)=><div ref={r} role="alert" className={cn('relative w-full rounded-lg border p-4',variant==='destructive'?'border-destructive/50 text-destructive':'bg-background text-foreground',className)} {...p}/>);
Alert.displayName='Alert';
const AlertDescription = React.forwardRef<HTMLParagraphElement,React.HTMLAttributes<HTMLParagraphElement>>(({className,...p},r)=><div ref={r} className={cn('text-sm [&_p]:leading-relaxed',className)} {...p}/>);
AlertDescription.displayName='AlertDescription';
const AlertTitle = React.forwardRef<HTMLParagraphElement,React.HTMLAttributes<HTMLHeadingElement>>(({className,...p},r)=><h5 ref={r} className={cn('mb-1 font-medium leading-none tracking-tight',className)} {...p}/>);
AlertTitle.displayName='AlertTitle';
export { Alert, AlertDescription, AlertTitle };
