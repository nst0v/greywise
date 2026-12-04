import { ru } from './content.ru';
import { uk } from './content.uk';
import { ruThreads } from './forum.ru';
import { ukThreads } from './forum.uk';
import { fanIdentity, personas } from './personas';

export function validateDemoCopy(): string[] {
  const issues: string[] = [];
  if (/[ыэъё]/iu.test(JSON.stringify([uk, ukThreads])))
    issues.push('Demo Ukrainian copy contains Russian-only letters.');
  if (JSON.stringify(Object.keys(ru).sort()) !== JSON.stringify(Object.keys(uk).sort()))
    issues.push('Demo locale fields differ.');
  if (personas.length !== 12) issues.push('Demo requires twelve personas.');
  const fans = Array.from({ length: 300 }, (_, index) => fanIdentity(index));
  if (new Set(fans.map((fan) => fan.nickname)).size !== 300)
    issues.push('Demo nicknames must be unique.');
  if (fans.some((fan) => fan.nickname.length > 24))
    issues.push('Demo nickname exceeds profile limit.');
  if (ruThreads.length !== 24 || ukThreads.length !== 16)
    issues.push('Demo conversations must keep a 60/40 language split.');
  const replies = [...ruThreads, ...ukThreads].flatMap((thread) => thread[3].split(' | '));
  if (replies.length !== 400 || new Set(replies).size !== 400)
    issues.push('Demo requires four hundred distinct authored replies.');
  if ([...ruThreads, ...ukThreads].some((thread) => thread[3].split(' | ').length < 6))
    issues.push('Each demo thread requires a complete conversation.');
  for (const copy of [ru, uk]) {
    if (
      copy.posts.length !== 8 ||
      copy.courses.length !== 3 ||
      copy.episodes.length !== 9 ||
      copy.reelTitles.length !== 12
    )
      issues.push('Demo editorial counts do not match the presentation.');
  }
  return issues;
}
