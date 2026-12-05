import { FLOOR_QUADRANTS } from '../_lib/floor-zones';

export const WHOLE_FLOOR_VIEW_ID = 'whole-floor';

type CustomAreaPickerProps = {
  viewId: string;
  onViewSelect: (viewId: string) => void;
};

const OPTIONS = [
  { id: WHOLE_FLOOR_VIEW_ID, name: 'Whole floor' },
  ...FLOOR_QUADRANTS,
];

const CustomAreaPicker = ({ viewId, onViewSelect }: CustomAreaPickerProps) => (
  <div role="group" aria-label="Show on map" className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex md:flex-col">
    {OPTIONS.map((option) => {
      const isCurrent = option.id === viewId;
      return (
        <button
          key={option.id}
          type="button"
          aria-pressed={isCurrent}
          onClick={() => onViewSelect(option.id)}
          className={`min-h-11 border-2 px-3 text-left font-display text-sm transition-colors duration-150 active:translate-y-px motion-reduce:transition-none md:min-h-9 ${isCurrent ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground'}`}
        >
          {option.name}
        </button>
      );
    })}
  </div>
);

export default CustomAreaPicker;
