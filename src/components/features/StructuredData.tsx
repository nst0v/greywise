import { headers } from 'next/headers';

export async function StructuredData({ json }: { json: string }) {
  return (
    <script
      type="application/ld+json"
      nonce={(await headers()).get('x-nonce') ?? undefined}
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
