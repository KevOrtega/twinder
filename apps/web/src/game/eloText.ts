import type { EloHistoryItem } from '@twinder/shared';

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function eloEventText(item: EloHistoryItem): string {
  const verb = item.reason === 'like_received' ? 'te dio like' : 'te pasó';
  return `Alguien con elo ${item.counterpartElo} ${verb}: ${signed(item.delta)}`;
}
