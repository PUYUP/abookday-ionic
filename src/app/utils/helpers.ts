import { format, isToday, isYesterday } from 'date-fns';

export default function groupByDate(sessions: any[]) {
    const groups = new Map<string, any[]>();

    for (const session of sessions) {
        const date = new Date(session.end_time);
        let label: string;

        if (isToday(date)) {
            label = 'Today';
        } else if (isYesterday(date)) {
            label = 'Yesterday';
        } else {
            label = format(date, 'd MMMM yyyy');
        }

        if (!groups.has(label)) {
            groups.set(label, []);
        }
        groups.get(label)!.push(session);
    }

    return Array.from(groups.entries()).map(([label, items]) => ({
        label,
        items,
        totalSeconds: items.reduce((sum, s) => sum + s.seconds_read, 0)
    }));
}

export const getInitials = (title: string): string => {
    const words = title.trim().split(/\s+/);

    if (words.length === 1) {
        return words[0].charAt(0).toUpperCase();
    }

    return (
        words[0].charAt(0) +
        words[1].charAt(0)
    ).toUpperCase();
}