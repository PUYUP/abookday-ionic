import { addDays, format, parseISO } from 'date-fns';

/** Calendar day in the user's timezone, as 'yyyy-MM-dd'. Timestamps are stored in UTC. */
export function toLocalDate(value: string | Date = new Date()): string {
    return format(new Date(value), 'yyyy-MM-dd');
}

/** Every day from start up to, but not including, end. Both are 'yyyy-MM-dd'. */
export function dateRange(start: string, end: string): string[] {
    const dates: string[] = [];
    for (let day = parseISO(start); day < parseISO(end); day = addDays(day, 1)) {
        dates.push(format(day, 'yyyy-MM-dd'));
    }
    return dates;
}
