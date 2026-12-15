'use client';

import { ChevronDown, MapPin } from 'lucide-react';
import { useRouter } from 'next/navigation';

export function EventCityFilter({
  label,
  selected,
  options,
}: {
  label: string;
  selected: string;
  options: { name: string; href: string }[];
}) {
  const router = useRouter();
  return (
    <label className="event-city">
      <MapPin aria-hidden size={17} />
      <span>{selected}</span>
      <ChevronDown aria-hidden size={16} />
      <select
        aria-label={label}
        value={selected}
        onChange={(event) => {
          const option = options[event.currentTarget.selectedIndex];
          if (option) router.push(option.href, { scroll: false });
        }}
      >
        {options.map(({ name }) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </label>
  );
}
