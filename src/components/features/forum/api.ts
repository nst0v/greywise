'use client';

export async function readForum<T>(
  action: string,
  params: Record<string, string | undefined>,
): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined) query.set(key, value);
  const response = await fetch(`/api/forum/${action}?${query}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('forum_read_failed');
  return response.json() as Promise<T>;
}

export async function postForum(action: string, input: object) {
  const response = await fetch(`/api/forum/${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error('forum_write_failed');
  const { z } = await import('zod');
  const resultSchema = z.object({
    ok: z.literal(true),
    id: z.number().optional(),
    url: z.string().optional(),
    active: z.boolean().optional(),
    count: z.number().optional(),
  });
  return resultSchema.parse(await response.json());
}

export async function uploadForum(file: File, locale: string) {
  const form = new FormData();
  form.set('image', file);
  form.set('locale', locale);
  const response = await fetch('/api/forum/upload', { method: 'POST', body: form });
  if (!response.ok) throw new Error('forum_upload_failed');
  const { z } = await import('zod');
  return z.object({ id: z.number(), url: z.string() }).parse(await response.json());
}
