import Link from 'next/link';
import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-[15px] font-semibold text-primary-foreground shadow-sm',
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
        <path
          d="M6.5 4.5h6.6L17.5 9v9.2a1.3 1.3 0 0 1-1.3 1.3H6.5A1.3 1.3 0 0 1 5.2 18.2V5.8a1.3 1.3 0 0 1 1.3-1.3Z"
          fill="currentColor"
          opacity="0.95"
        />
        <path d="M13 4.5V9a.8.8 0 0 0 .8.8h3.7" fill="#B4532A" />
        <path d="M8.2 12.4h7.6M8.2 15.4h5.2" stroke="#B4532A" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function Brand({ href = '/dashboard', className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
        className,
      )}
    >
      <BrandMark />
      <span className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">DocSpace</span>
    </Link>
  );
}
