import { Book } from '../db/models/book.model';
import { findExactMatch, prepareVoiceSession } from './voice-session';

const info = (from_page: number, to_page: number, title = 'Laskar Pelangi') =>
  ({ title, from_page, to_page, reading_time_minutes: 20 });
const book = (title: string, changes: Partial<Book> = {}) =>
  ({ id: title, title, pages: 300, last_read_page: 0, ...changes } as Book);

describe('prepareVoiceSession', () => {
  it('uses the pages that were spoken', () => {
    expect(prepareVoiceSession(info(11, 15), 'laskar pelangi halaman 11 sampai 15, 20 menit')).toEqual(
      { title: 'Laskar Pelangi', from_page: 11, to_page: 15, minutes: 20 });
  });

  it('ignores pages the AI made up', () => {
    const result = prepareVoiceSession(info(1, 40), 'laskar pelangi 20 menit', book('Laskar Pelangi', { last_read_page: 50 }));
    expect(result.from_page).toBe(51);
    expect(result.to_page).toBeNull();
  });

  it('continues from the last read page when only the end was spoken', () => {
    const reading = book('Laskar Pelangi', { last_read_page: 30 });
    expect(prepareVoiceSession(info(1, 40), 'laskar pelangi sampai halaman 40', reading).from_page).toBe(31);
    expect(prepareVoiceSession(info(1, 20), 'laskar pelangi sampai halaman 20', reading).from_page).toBe(1);
  });

  it('handles an unknown title and a missing answer', () => {
    expect(prepareVoiceSession(info(5, 9, 'Unknown Title'), 'halaman 5 sampai 9').title).toBe('');
    expect(prepareVoiceSession(null, 'halaman 5')).toEqual({ title: '', from_page: 1, to_page: null, minutes: null });
  });
});

describe('findExactMatch', () => {
  it('does not settle for one shared word', () => {
    expect(findExactMatch('Laskar Pelangi', [book('Pelangi Senja')])).toBeNull();
  });

  it('accepts a longer or shorter form of the title', () => {
    expect(findExactMatch('laskar pelangi', [book('Laskar Pelangi: Edisi Baru'), book('Bumi')])?.title).toBe('Laskar Pelangi: Edisi Baru');
    expect(findExactMatch('Bumi karya Tere Liye', [book('Bumi'), book('Bulan')])?.title).toBe('Bumi');
  });

  it('prefers the identical title and leaves real doubt to the reader', () => {
    expect(findExactMatch('Bumi', [book('Bumi Manusia'), book('Bumi')])?.title).toBe('Bumi');
    expect(findExactMatch('Bumi', [book('Bumi Manusia'), book('Bumi Cinta')])).toBeNull();
  });
});
