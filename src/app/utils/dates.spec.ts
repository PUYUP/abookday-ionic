import { dateRange, toLocalDate } from './dates';

describe('dates', () => {
  it('uses the local calendar day', () => {
    expect(toLocalDate(new Date(2026, 0, 5, 0, 30).toISOString())).toBe('2026-01-05');
    expect(toLocalDate(new Date(2026, 0, 5, 23, 30).toISOString())).toBe('2026-01-05');
  });

  it('lists the days of a range without its end', () => {
    expect(dateRange('2026-02-27', '2026-03-02')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
    expect(dateRange('2026-03-02', '2026-03-02')).toEqual([]);
  });
});
