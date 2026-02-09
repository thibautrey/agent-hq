import { cn } from '@/lib/utils'

const variants = {
  default: 'bg-white text-slate-900 border border-slate-200 hover:bg-slate-50',
  primary: 'bg-slate-950 text-white shadow-sm shadow-slate-900/10 hover:bg-slate-900',
  ghost: 'bg-transparent border border-slate-200 text-slate-700 hover:bg-white/60',
  positive: 'bg-emerald-600 text-white shadow-sm shadow-emerald-900/10 hover:bg-emerald-700',
}

const sizes = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm font-medium',
  lg: 'px-5 py-2.5 text-base font-semibold',
}

export function Button({ className, variant = 'default', size = 'md', ...props }) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl transition active:translate-y-[0.5px]',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}
