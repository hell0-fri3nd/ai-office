'use client';

import { ChevronDown } from 'lucide-react';
import { Fragment, useState } from 'react';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import { FLOOR_SETS, quadrantOf, setsIn } from '../lib/floor-sets';
import { FLOOR_QUADRANTS } from '../lib/floor-zones';

export const WHOLE_FLOOR_VIEW_ID = 'whole-floor';

type CustomAreaPickerProps = {
  viewId: string;
  onViewSelect: (viewId: string) => void;
};

type Option = { id: string; name: string };

const AREAS: Option[] = [{ id: WHOLE_FLOOR_VIEW_ID, name: 'Whole floor' }, ...FLOOR_QUADRANTS];

// The pixel look on top of the shadcn parts: a 2 px square frame, and the pressed one filled in.
const OPTION =
  'min-h-11 justify-start border-2 border-border px-3 font-display text-sm font-normal text-muted-foreground hover:border-foreground hover:bg-transparent hover:text-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:transition-none md:min-h-9';
// A thing in the open list: compact, since the list sits over the map.
const THING =
  'min-h-11 w-full justify-start px-2 font-display text-sm font-normal text-muted-foreground hover:bg-background hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:transition-none md:min-h-8';

// On the whole floor: the areas, as a list. The panel sits over empty ground there. Pressing the
// pressed area again sends an empty value, which is ignored so one area always stays pressed.
const AreaList = ({ viewId, onViewSelect }: CustomAreaPickerProps) => (
  <ToggleGroup
    aria-label="Show on map"
    orientation="vertical"
    spacing={2}
    value={[viewId]}
    onValueChange={(value) => value[0] && onViewSelect(value[0])}
    // Phone: the areas wrap into rows that fill the bottom bar. Desktop: one column.
    className="w-full max-md:flex-row! max-md:flex-wrap"
  >
    {AREAS.map((option) => (
      <ToggleGroupItem key={option.id} value={option.id} className={`${OPTION} max-md:grow`}>
        {option.name}
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);

// Where to look on the map. On the whole floor it lists the areas. Inside an area the map fills the
// window, so the panel shrinks to a trail back out (Whole floor › area › thing) and keeps the things in
// the area behind one button: the list only covers the map while someone is choosing from it.
// Escape closes the list first (the popover stops the key there); only the next Escape steps out of the
// area (custom-office-view).
const CustomAreaPicker = ({ viewId, onViewSelect }: CustomAreaPickerProps) => {
  const area = FLOOR_QUADRANTS.find(({ id }) => id === viewId) ?? (FLOOR_SETS.some(({ id }) => id === viewId) ? quadrantOf(viewId) : undefined);
  const thing = FLOOR_SETS.find(({ id }) => id === viewId);
  const things = area ? setsIn(area.id) : [];
  // Which area the list is open in, so it closes by itself on the way to another area.
  const [openIn, setOpenIn] = useState<string>();
  const isOpen = area !== undefined && openIn === area.id;

  if (!area) return <AreaList viewId={viewId} onViewSelect={onViewSelect} />;

  const trail: Option[] = [AREAS[0], area, ...(thing ? [thing] : [])];
  const choose = (id: string) => {
    setOpenIn(undefined);
    onViewSelect(id);
  };

  return (
    <div className="flex flex-col gap-2 px-1">
      <Breadcrumb aria-label="Map location">
        <BreadcrumbList className="gap-x-2 gap-y-1 font-display">
          {trail.map((step, index) =>
            index === trail.length - 1 ? (
              <BreadcrumbItem key={step.id}>
                <BreadcrumbPage aria-current="location">{step.name}</BreadcrumbPage>
              </BreadcrumbItem>
            ) : (
              <Fragment key={step.id}>
                <BreadcrumbItem>
                  {/* A step back up the trail: reads as a link, acts as a button, with a 24 px target. */}
                  <BreadcrumbLink
                    render={<button type="button" />}
                    onClick={() => choose(step.id)}
                    className="min-h-6 underline-offset-4 hover:underline motion-reduce:transition-none"
                  >
                    {step.name}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </Fragment>
            ),
          )}
        </BreadcrumbList>
      </Breadcrumb>
      {things.length > 0 && (
        <Popover open={isOpen} onOpenChange={(open) => setOpenIn(open ? area.id : undefined)}>
          <PopoverTrigger
            render={
              <Button variant="outline" className={`${OPTION} justify-between gap-4 bg-transparent`} />
            }
          >
            Things here ({things.length})
            <ChevronDown aria-hidden className="transition-transform group-aria-expanded/button:rotate-180 motion-reduce:transition-none" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            aria-label={`In the ${area.name}`}
            className="w-56 gap-0 border-2 border-border p-1 shadow-[4px_4px_0_0_var(--background)] ring-0"
          >
            <ToggleGroup
              aria-label={`In the ${area.name}`}
              orientation="vertical"
              spacing={0}
              value={thing ? [thing.id] : []}
              // Picking the thing already shown still closes the list.
              onValueChange={(value) => choose(value[0] ?? viewId)}
              className="w-full"
            >
              {things.map((option) => (
                <ToggleGroupItem key={option.id} value={option.id} className={THING}>
                  {option.name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
};

export default CustomAreaPicker;
