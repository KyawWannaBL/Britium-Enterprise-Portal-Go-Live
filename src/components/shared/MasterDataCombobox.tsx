// @ts-nocheck
import { useState } from 'react';
import { Input } from '@/components/ui/input';
interface Props { placeholder?: string; value?: string; onChange?: (v: string) => void; }
export default function MasterDataCombobox({ placeholder = 'Search...', value = '', onChange }: Props) {
  return <Input placeholder={placeholder} value={value} onChange={e => onChange?.(e.target.value)} />;
}
