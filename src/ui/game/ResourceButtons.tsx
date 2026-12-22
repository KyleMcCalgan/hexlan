import type { Resource } from '@/engine';
import { Button } from '../components/Button';
import { RESOURCE_LIST, resourceName } from './format';

/** Picks one resource with a row of buttons. */
export function ResourceButtons({
  label,
  value,
  onChange,
  note,
}: {
  label: string;
  value: Resource;
  onChange: (r: Resource) => void;
  note?: (r: Resource) => string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1">
      <span className="text-sm font-bold">{label}</span>
      <div className="flex flex-wrap gap-2">
        {RESOURCE_LIST.map((r) => (
          <Button
            key={r}
            variant={value === r ? 'primary' : 'secondary'}
            aria-pressed={value === r}
            onClick={() => {
              onChange(r);
            }}
          >
            {note === undefined ? resourceName(r) : `${resourceName(r)} (${note(r)})`}
          </Button>
        ))}
      </div>
    </div>
  );
}
