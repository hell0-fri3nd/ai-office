import { FLOOR_SETS, quadrantOf, setsIn } from '../_lib/floor-sets';
import { FLOOR_QUADRANTS } from '../_lib/floor-zones';

export const WHOLE_FLOOR_VIEW_ID = 'whole-floor';

type CustomAreaPickerProps = {
  viewId: string;
  onViewSelect: (viewId: string) => void;
};

const AREAS = [{ id: WHOLE_FLOOR_VIEW_ID, name: 'Whole floor' }, ...FLOOR_QUADRANTS];

const OPTION =
  'min-h-11 border-2 px-3 text-left font-display text-sm transition-colors duration-150 active:translate-y-px motion-reduce:transition-none md:min-h-9';
const optionState = (isCurrent: boolean) =>
  isCurrent
    ? 'border-foreground bg-foreground text-background'
    : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground';

type Option = { id: string; name: string };

const Options = ({ label, options, viewId, onViewSelect, className }: { label: string; options: Option[]; viewId: string; onViewSelect: (id: string) => void; className: string }) => (
  <div role="group" aria-label={label} className={className}>
    {options.map((option) => (
      <button
        key={option.id}
        type="button"
        aria-pressed={option.id === viewId}
        onClick={() => onViewSelect(option.id)}
        className={`${OPTION} ${optionState(option.id === viewId)}`}
      >
        {option.name}
      </button>
    ))}
  </div>
);

// Where to look on the map. On the whole floor it lists the areas; inside an area it lists the things
// in it you can zoom in on, with the way back out first (the same as the map's own clicks and Escape).
const CustomAreaPicker = ({ viewId, onViewSelect }: CustomAreaPickerProps) => {
  const area = FLOOR_QUADRANTS.find(({ id }) => id === viewId) ?? (FLOOR_SETS.some(({ id }) => id === viewId) ? quadrantOf(viewId) : undefined);
  const things = area ? setsIn(area.id) : [];

  if (!area) {
    return (
      <Options
        label="Show on map"
        options={AREAS}
        viewId={viewId}
        onViewSelect={onViewSelect}
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex md:flex-col"
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Options
        label="Show on map"
        options={[AREAS[0], area]}
        viewId={viewId}
        onViewSelect={onViewSelect}
        className="grid grid-cols-2 gap-2 md:flex md:flex-col"
      />
      {things.length > 0 && (
        <Options
          label={`In the ${area.name}`}
          options={things}
          viewId={viewId}
          onViewSelect={onViewSelect}
          className="grid grid-cols-2 gap-2 border-t-2 border-border pt-3"
        />
      )}
    </div>
  );
};

export default CustomAreaPicker;
