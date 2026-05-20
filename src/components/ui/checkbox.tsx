// @ts-nocheck
import * as React from 'react';
import { cn } from '@/lib/cn';
const Checkbox = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({className,...p},r)=><input type="checkbox" ref={r} className={cn('h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary',className)} {...p}/>);
Checkbox.displayName='Checkbox';
export { Checkbox };
