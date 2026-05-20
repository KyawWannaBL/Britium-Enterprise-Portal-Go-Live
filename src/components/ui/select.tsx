// @ts-nocheck
import * as React from 'react';
import { cn } from '@/lib/cn';
function Select({value,onValueChange,children,...p}: any){ return <div {...p}>{typeof children==='function'?children({value,onChange:(e:any)=>onValueChange?.(e.target.value)}):children}</div>; }
function SelectTrigger({className,children,...p}: any){ return <div className={cn('flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm',className)} {...p}>{children}<span>▼</span></div>; }
function SelectValue({placeholder,...p}: any){ return <span {...p}>{p.children||placeholder}</span>; }
function SelectContent({children,...p}: any){ return <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md" {...p}>{children}</div>; }
function SelectItem({value,children,...p}: any){ return <div className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm hover:bg-accent" data-value={value} {...p}>{children}</div>; }
function SelectGroup({children,...p}: any){ return <div {...p}>{children}</div>; }
function SelectLabel({children,...p}: any){ return <div className="py-1.5 pl-8 pr-2 text-sm font-semibold" {...p}>{children}</div>; }
function SelectSeparator({...p}: any){ return <div className="-mx-1 my-1 h-px bg-muted" {...p}/>; }
export { Select, SelectTrigger, SelectValue, SelectContent, SelectItem, SelectGroup, SelectLabel, SelectSeparator };
