import { Book } from '../db/models/book.model';
import { BookGPTResponse } from '../models/book.models';

export interface VoiceSession {
    title: string;
    from_page: number | null;
    to_page: number | null;
    minutes: number | null;
}

/**
 * Prepare what the AI understood for review. The AI fills gaps with made-up values,
 * so a page number is only used when it was really spoken.
 */
export function prepareVoiceSession(
    info: BookGPTResponse | null, transcript: string, book?: Book | null
): VoiceSession {
    const spoken = new Set((transcript.match(/\d+/g) ?? []).map(Number));
    const heard = (page?: number) => page && spoken.has(page) ? page : null;

    const title = info?.title?.trim() ?? '';
    const to_page = heard(info?.to_page);
    let from_page = heard(info?.from_page);

    // "until page 40" continues from where the reader stopped
    if (!from_page) {
        const next = (book?.last_read_page ?? 0) + 1;
        const limit = to_page ?? book?.pages ?? Infinity;
        from_page = next <= limit ? next : 1;
    }

    return {
        title: /^unknown\b/i.test(title) ? '' : title,
        from_page,
        to_page,
        minutes: info?.reading_time_minutes || null,
    };
}

/** The first book whose title contains every word of the spoken title, or the other way around. */
export function findExactMatch(title: string, books: Book[]): Book | null {
    const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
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
