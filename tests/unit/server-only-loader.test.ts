import { describe, expect, it, vi } from 'vitest';

import { resolve } from '../../scripts/server-only-loader.mjs';

describe('standalone Node server module marker', () => {
  it('only substitutes the React build marker and delegates actual modules unchanged', async () => {
    const context = { parentURL: 'file:///maintenance.mjs' };
    const next = vi.fn().mockResolvedValue({ url: 'node:crypto' });
    await expect(resolve('server-only', context, next)).resolves.toEqual({
      url: 'data:text/javascript,export{}',
      shortCircuit: true,
    });
    expect(next).not.toHaveBeenCalled();
    await expect(resolve('node:crypto', context, next)).resolves.toEqual({ url: 'node:crypto' });
    expect(next).toHaveBeenCalledWith('node:crypto', context);
  });
});
