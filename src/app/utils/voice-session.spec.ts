import { Book } from '../db/models/book.model';
import { BookGPTResponse } from '../models/book.models';
import { findExactMatch, prepareVoiceSession } from './voice-session';

const info = (changes: Partial<BookGPTResponse>): BookGPTResponse =>
  ({ title: 'Laskar Pelangi', from_page: null, to_page: null, pages_read: null, note: null, reading_time_minutes: 20, ...changes });
const book = (title: string, changes: Partial<Book> = {}) =>
  ({ id: title, title, pages: 300, last_read_page: 0, ...changes } as Book);

describe('prepareVoiceSession', () => {
  const reading = book('Laskar Pelangi', { last_read_page: 30 });
  const pages = (changes: Partial<BookGPTResponse>) => {
    const { from_page, to_page } = prepareVoiceSession(info(changes), reading);
    return [from_page, to_page];
  };

  it('uses the pages that were said', () => {
    expect(pages({ from_page: 11, to_page: 15 })).toEqual([11, 15]);
  });

  it('continues from the last read page and leaves an unsaid end empty', () => {
    expect(pages({})).toEqual([31, null]);
    expect(pages({ to_page: 40 })).toEqual([31, 40]);
    expect(pages({ to_page: 20 })).toEqual([1, 20]);
  });

  it('works out the range from an amount of pages', () => {
    expect(pages({ pages_read: 30 })).toEqual([31, 60]);
    expect(pages({ pages_read: 10, to_page: 50 })).toEqual([41, 50]);
  });

  it('handles a missing answer', () => {
    expect(prepareVoiceSession(null)).toEqual({ title: '', from_page: 1, to_page: null, minutes: null });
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

  it('matches titles in other scripts and without accents', () => {
    expect(findExactMatch('cien anos de soledad', [book('Cien años de soledad')])).not.toBeNull();
    expect(findExactMatch('ノルウェイの森', [book('ノルウェイの森')])).not.toBeNull();
    expect(findExactMatch('गोदान', [book('गोदान')])).not.toBeNull();
    expect(findExactMatch('война и мир', [book('Война и мир')])).not.toBeNull();
  });

  it('prefers the identical title and leaves real doubt to the reader', () => {
    expect(findExactMatch('Bumi', [book('Bumi Manusia'), book('Bumi')])?.title).toBe('Bumi');
    expect(findExactMatch('Bumi', [book('Bumi Manusia'), book('Bumi Cinta')])).toBeNull();
  });
});
