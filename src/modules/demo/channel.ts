// Fixed references to public @GreyWiese uploads. The live feed rotates after 15 videos.
// The age is for the fictional diary, independent of the upload date on YouTube.
const episodes = {
  'demo-blog-stories': ['vQrJolfitRY', 0.06],
  'demo-blog-backstage': ['j_YNamRisG8', 0.27],
  'demo-blog-week': ['JtQBF0oqIZY', 0.74],
  'demo-blog-answers': ['4jWdceCWpaY', 0.43],
  'demo-blog-fans': ['xr5R1Wzyipg', 4.2],
  'demo-blog-together': ['a8azTh4NkEM', 2.12],
  'demo-blog-archive': ['wLF-4hhwL9o', 5.42],
  'demo-notebook-1': ['qKKhtjTrAp8', 2.68],
  'demo-notebook-2': ['NFuc8vYLmnk', 2.47],
  'demo-notebook-3': ['ao2r6vvA6_k', 4.03],
  'demo-notebook-4': ['V7TVR4cu4SY', 3.94],
  'demo-notebook-5': ['s3J3ifLnPI0', 3.2],
  'demo-notebook-6': ['j6yFPDSKeTM', 1.02],
  'demo-notebook-7': ['z4-XWyXrOvg', 0.87],
  'demo-notebook-8': ['N-HOgiBNEiw', 18.3],
  'demo-channel-service': ['B_fni7niGPc', 5.64],
  'demo-channel-gucci': ['aFeKAgtsitA', 7.1],
  'demo-channel-station': ['4aZ5owyANRA', 9.04],
  'demo-channel-winter': ['DZ1PEZa-3Ak', 9.8],
  'demo-channel-riga': ['6CJlKMA9dg4', 10.96],
  'demo-channel-market': ['-844P-ks_as', 11.6],
  'demo-channel-fair': ['42tM2vZjBrc', 12.3],
  'demo-channel-tree': ['nhn6d9Q1Aa0', 14.2],
  'demo-channel-unboxing': ['gKeQPMZC0b8', 15.8],
  'demo-channel-lights': ['FukDYU5q9kY', 16.3],
  'demo-channel-japan': ['iGXIxmHhDvU', 18.7],
  'demo-channel-kimono': ['ANn0oM3eWuc', 20.45],
  'demo-channel-daikon': ['BoY6Fes7GTw', 21.3],
  'demo-channel-sushi': ['EhwMukXESbs', 23.8],
  'demo-channel-tokyo': ['m87CFUnYF_o', 25.9],
} as const;

export function demoEpisode(slug: string) {
  if (!Object.hasOwn(episodes, slug)) return;
  const [id, daysAgo] = episodes[slug as keyof typeof episodes];
  return { id, daysAgo, url: 'https://www.youtube.com/watch?v=' + id };
}

// Only the five seeded discussions in Clips link to obsolete CMS video placeholders.
const clipSources = [
  'demo-blog-stories',
  'demo-notebook-7',
  'demo-blog-fans',
  'demo-blog-backstage',
  'demo-blog-week',
] as const;

export function demoClipUrl(externalId: string) {
  const match = /^demo-placeholder-([1-5])$/u.exec(externalId);
  const slug = match && clipSources[Number(match[1]) - 1];
  return slug ? demoEpisode(slug)?.url : undefined;
}
