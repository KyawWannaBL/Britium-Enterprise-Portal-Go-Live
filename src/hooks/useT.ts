// @ts-nocheck
import { t } from '@/lib/index';
import { useAppState } from '@/hooks/useAppState';
export function useT() {
  const { language } = useAppState();
  return (key: string, fallback?: string) => t(key, language) || fallback || key;
}
export default useT;
