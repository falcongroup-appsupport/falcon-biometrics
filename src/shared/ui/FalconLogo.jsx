import logoUrl from '@/assets/falcon-logo.png';
import { cn } from '@/shared/utils/cn';

export { logoUrl };

/**
 * Falcon Group icon on a light tile — the logo's charcoal swoosh needs a light backdrop,
 * so it reads the same on the teal sidebar, the login page and in dark mode.
 */
export function FalconLogo({ className, imgClassName, alt = 'Falcon Group' }) {
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-xl bg-white p-1.5 shadow-sm shadow-black/20 ring-1 ring-black/5', className)}>
      <img src={logoUrl} alt={alt} width={256} height={256} draggable={false} className={cn('size-full object-contain', imgClassName)} />
    </span>
  );
}
