import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn((_options: { enabled: boolean }) => ({ data: undefined })));
vi.mock('@tanstack/react-query', () => ({
  useQuery: query,
  useMutation: vi.fn(),
  useQueryClient: vi.fn(),
}));

import { useSafetyState } from '@/components/features/safety/tools';

function Probe({ enabled }: { enabled?: boolean }) {
  useSafetyState(enabled);
  return null;
}

it('keeps private safety reads disabled for inactive composers and available to active account tools', () => {
  renderToStaticMarkup(<Probe enabled={false} />);
  expect(query).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
  renderToStaticMarkup(<Probe />);
  expect(query).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: true }));
});
