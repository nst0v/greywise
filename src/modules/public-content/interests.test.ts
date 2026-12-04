import { describe, expect, it } from 'vitest';

import { interestStorageKey, storedInterestIds } from './interests';
import { contentInterests, editorialBlocks } from './sanitize';

const ru = [
  { id: 'row-1', text: 'Петь своим голосом' },
  { id: 'row-2', text: 'Попробовать запись' },
];
const uk = [
  { id: 'row-2', text: 'Спробувати запис' },
  { id: 'row-1', text: 'Співати по-своєму' },
];

describe('scoped course and CMS choices', () => {
  it('keeps stable row selections across locale changes, reordered rows and copy edits', () => {
    const saved = JSON.stringify(['row-1']);
    expect(storedInterestIds(saved, ru)).toEqual(['row-1']);
    expect(storedInterestIds(saved, uk)).toEqual(['row-1']);
    expect(storedInterestIds(saved, [{ ...uk[1], id: 'row-1', text: 'Новий текст' }])).toEqual([
      'row-1',
    ]);
    expect(storedInterestIds(saved, [{ id: 'row-3', text: ru[0]?.text ?? '' }])).toEqual([]);
  });

  it('separates records and blocks and never imports old global label selections', () => {
    expect(interestStorageKey('courses:1:audience')).not.toBe(
      interestStorageKey('courses:2:audience'),
    );
    expect(interestStorageKey('pages:home:block:first')).not.toBe(
      interestStorageKey('pages:home:block:second'),
    );
    expect(storedInterestIds(JSON.stringify([ru[0]?.text]), ru)).toEqual([]);
    expect(storedInterestIds('{broken', ru)).toEqual([]);
    expect(storedInterestIds(JSON.stringify(['row-1', 'row-1', null, 'removed']), ru)).toEqual([
      'row-1',
    ]);
  });

  it('preserves only public Payload block and row identity through sanitization', () => {
    expect(contentInterests([...ru, { text: 'No persisted identity' }])).toEqual(ru);
    expect(
      editorialBlocks([
        {
          id: 'block-1',
          blockType: 'audienceChecklist',
          items: [{ ...ru[0], internal: 'private' }],
        },
      ]),
    ).toEqual([{ id: 'block-1', blockType: 'audienceChecklist', items: [ru[0]] }]);
  });
});
