import { SessionResponse } from 'src/app/models/session.model';
import { formatDuration } from 'src/app/utils/duration';
import { drawMonthCard, toCardData } from './month-card.drawing';

const month = new Date(2026, 1, 1);
const session = (book: string, day: number, hour: number, changes: object = {}) => ({
  start_time: new Date(2026, 1, day, hour).toISOString(), seconds_read: 600,
  book: { id: book, title: book, progress_bar_color: '#a7e6ff', private: 0, ...changes },
} as SessionResponse);

describe('month card', () => {
  it('shows each book once a day and never a private one', () => {
    const data = toCardData([
      session('b', 3, 20), session('a', 3, 8), session('a', 3, 9), session('a', 5, 0),
      session('secret', 3, 10, { private: 1 }), session('secret', 9, 10, { private: 1 }),
    ], month);
    expect([...data.days.keys()].sort()).toEqual([3, 5]);
    expect(data.days.get(3)!.map(book => book.id)).toEqual(['a', 'b']);
    expect([data.books, data.seconds]).toEqual([2, 2400]);
  });

  it('can be saved, also when a cover is missing', async () => {
    const canvas = document.createElement('canvas');
    await drawMonthCard(canvas, toCardData([session('a', 3, 8, { cover_url: 'blob:gone' })], month));
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve));
    expect([canvas.width, canvas.height]).toEqual([1080, 1920]);
    expect(blob!.size).toBeGreaterThan(10000);
  });

  it('formats durations', () => {
    expect([0, 2700, 7200, 7500].map(formatDuration)).toEqual(['0 min', '45 min', '2 h', '2 h 5 min']);
  });
});
