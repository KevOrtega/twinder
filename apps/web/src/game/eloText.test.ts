import { eloEventText } from './eloText';

test('describes a received like', () => {
  expect(eloEventText({ at: '', delta: 12, eloAfter: 1012, reason: 'like_received', counterpartElo: 1340 })).toBe(
    'Alguien con elo 1340 te dio like: +12',
  );
});

test('describes a received pass', () => {
  expect(eloEventText({ at: '', delta: -8, eloAfter: 992, reason: 'pass_received', counterpartElo: 1340 })).toBe(
    'Alguien con elo 1340 te pasó: -8',
  );
});
