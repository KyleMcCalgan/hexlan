import { t } from '@/i18n';
import { Art } from '../art';

interface BackButtonProps {
  onClick: () => void;
  /** Where it leads, when "Back" alone does not say enough. */
  label?: string;
  className?: string;
}

/** The one way to leave a page (D-103): a round arrow at the top left. */
export function BackButton({ onClick, label, className = 'page-back' }: BackButtonProps) {
  return (
    <button
      type="button"
      aria-label={label ?? t('common.back')}
      className={`btn back-button ${className}`}
      onClick={onClick}
    >
      <Art name="chevron" size={24} className="-scale-x-100" />
    </button>
  );
}
