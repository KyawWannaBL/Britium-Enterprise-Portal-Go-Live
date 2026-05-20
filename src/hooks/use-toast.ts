// @ts-nocheck
export function useToast() {
  return {
    toast: ({ title='', description='', variant='' }: any = {}) => {
      if (variant === 'destructive') console.error(title, description);
      else console.log(title, description);
    },
  };
}
export function toast(opts: any) { console.log(opts?.title, opts?.description); }
