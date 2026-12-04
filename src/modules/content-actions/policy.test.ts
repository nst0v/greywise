import { beforeEach, describe, expect, it, vi } from 'vitest';

import { features } from '@/config/features';

const mocks = vi.hoisted(() => ({
  policy: vi.fn(),
  requireUser: vi.fn(),
  runForumAction: vi.fn(),
}));
vi.mock('@/modules/settings/runtime', () => ({ getSitePolicy: mocks.policy }));
vi.mock('@/modules/auth/guards', () => ({ requireUser: mocks.requireUser }));
vi.mock('@/modules/forum/mutations', () => ({ runForumAction: mocks.runForumAction }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: vi.fn() }));

import { assertContentAccess, runContentAction } from './service';

import type { Payload, PayloadRequest } from 'payload';

const findByID = vi.fn();
const payload = { findByID } as unknown as Payload;
const req = { context: {} } as PayloadRequest;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.policy.mockResolvedValue({ features: { ...features }, maintenanceMode: false });
  mocks.runForumAction.mockResolvedValue({ ok: true });
  findByID.mockResolvedValue({ id: 4, _status: 'published' });
});

describe('runtime policy at content writes', () => {
  it('rejects attendance when the artist disables events before reading the event', async () => {
    mocks.policy.mockResolvedValue({
      features: { ...features, events: false },
      maintenanceMode: false,
    });
    await expect(assertContentAccess(payload, req, 'events', 4, 'ru')).rejects.toMatchObject({
      status: 404,
    });
    expect(findByID).not.toHaveBeenCalled();
  });

  it('blocks course waitlist access during maintenance and gallery access under disabled fans', async () => {
    mocks.policy.mockResolvedValueOnce({ features: { ...features }, maintenanceMode: true });
    await expect(assertContentAccess(payload, req, 'courses', 4, 'ru')).rejects.toMatchObject({
      status: 404,
    });
    mocks.policy.mockResolvedValueOnce({
      features: { ...features, fans: false },
      maintenanceMode: false,
    });
    await expect(assertContentAccess(payload, req, 'galleryItems', 4, 'ru')).rejects.toMatchObject({
      status: 404,
    });
    expect(findByID).not.toHaveBeenCalled();
  });

  it('blocks comment and discussion delegation when the forum is disabled', async () => {
    mocks.policy.mockResolvedValue({
      features: { ...features, forum: false },
      maintenanceMode: false,
    });
    await expect(
      runContentAction(
        'comment',
        { id: 4, collection: 'threads', body: 'A reply', locale: 'ru' },
        new Headers(),
      ),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      runContentAction('discuss', { id: 4, collection: 'events', locale: 'ru' }, new Headers()),
    ).rejects.toMatchObject({ status: 404 });
    expect(mocks.runForumAction).not.toHaveBeenCalled();
    expect(mocks.requireUser).not.toHaveBeenCalled();
  });

  it('blocks comment delegation during maintenance', async () => {
    mocks.policy.mockResolvedValue({ features: { ...features }, maintenanceMode: true });
    await expect(
      runContentAction(
        'comment',
        { id: 4, collection: 'threads', body: 'A reply', locale: 'ru' },
        new Headers(),
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(mocks.runForumAction).not.toHaveBeenCalled();
  });

  it('preserves ordinary authorized reads and enabled forum delegation', async () => {
    await expect(assertContentAccess(payload, req, 'events', 4, 'ru')).resolves.toMatchObject({
      id: 4,
    });
    const headers = new Headers();
    await expect(
      runContentAction(
        'comment',
        { id: 4, collection: 'threads', body: 'A reply', locale: 'ru' },
        headers,
      ),
    ).resolves.toEqual({ ok: true });
    expect(mocks.runForumAction).toHaveBeenCalledWith(
      'reply',
      { thread: 4, body: 'A reply', locale: 'ru' },
      headers,
    );
  });
});
