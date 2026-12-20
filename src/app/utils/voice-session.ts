import { Book } from '../db/models/book.model';
import { BookGPTResponse } from '../models/book.models';

export interface VoiceSession {
    title: string;
    from_page: number | null;
    to_page: number | null;
    minutes: number | null;
}

/**
 * Prepare what the AI understood for review. The service only returns what was really said,
 * in any language, so the gaps are filled from the book's progress or left to the reader.
 */
export function prepareVoiceSession(info: BookGPTResponse | null, book?: Book | null): VoiceSession {
    const pages_read = info?.pages_read ?? null;
    let from_page = info?.from_page ?? null;
    let to_page = info?.to_page ?? null;

    if (!from_page && to_page && pages_read && to_page >= pages_read) {
        from_page = to_page - pages_read + 1;
    }
    // "until page 40" continues from where the reader stopped
    if (!from_page) {
        const next = (book?.last_read_page ?? 0) + 1;
        from_page = next <= (to_page ?? book?.pages ?? Infinity) ? next : 1;
    }
    // "I read 30 pages"
    if (!to_page && pages_read) {
        to_page = from_page + pages_read - 1;
    }

    return {
        title: info?.title?.trim() ?? '',
        from_page,
        to_page,
        minutes: info?.reading_time_minutes ?? null,
    };
}

/** The first book whose title contains every word of the spoken title, or the other way around. */
export function findExactMatch(title: string, books: Book[]): Book | null {
    const words = (text: string) => text
        .normalize('NFKD')
        .replace(/\p{Mn}/gu, '') // speech often drops accents
        .toLowerCase()
        .split(/[^\p{L}\p{M}\p{N}]+/u)
        .filter(Boolean);
    const spoken = words(title);
    if (spoken.length === 0) return null;

    const matches = books.filter(book => {
        const own = words(book.title);
        return own.length > 0 && (spoken.every(w => own.includes(w)) || own.every(w => spoken.includes(w)));
    });
    // two equally good candidates: let the reader choose
    const same = matches.filter(book => words(book.title).join(' ') === spoken.join(' '));
    if (same.length === 1) return same[0];
    return matches.length === 1 ? matches[0] : null;
}
