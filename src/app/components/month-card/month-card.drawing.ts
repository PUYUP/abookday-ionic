import { endOfMonth, format, getDay } from 'date-fns';
import { SessionResponse } from 'src/app/models/session.model';
import { getTextColor } from 'src/app/utils/color-luminance';
import { toLocalDate } from 'src/app/utils/dates';
import { formatDuration } from 'src/app/utils/duration';
import { getInitials } from 'src/app/utils/helpers';

export interface CardBook {
  id: string;
  title: string;
  cover_url?: string | null;
  color: string;
}

export interface MonthCardData {
  /** First day of the month */
  month: Date;
  /** Books per day of the month (1 to 31), in reading order */
  days: Map<number, CardBook[]>;
  books: number;
  seconds: number;
}

/** Private books are left out: the card is made to be shown to others. */
export function toCardData(sessions: SessionResponse[], month: Date): MonthCardData {
  const days = new Map<number, CardBook[]>();
  const ids = new Set<string>();
  let seconds = 0;
  const shown = sessions
    .filter(session => session.book && Number(session.book.private) !== 1)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  for (const { book, start_time, seconds_read } of shown) {
    const day = Number(toLocalDate(start_time).slice(8, 10));
    const books = days.get(day) ?? [];
    if (!books.some(item => item.id === book.id)) {
      books.push({ id: book.id, title: book.title, cover_url: book.cover_url, color: book.progress_bar_color || '#dbeafe' });
    }
    days.set(day, books);
    ids.add(book.id);
    seconds += seconds_read;
  }
  return { month, days, books: ids.size, seconds };
}

const WIDTH = 1080;
const HEIGHT = 1920;
const MARGIN = 70;
const GAP = 14;
const CELL_W = (WIDTH - 2 * MARGIN - 6 * GAP) / 7;
const CELL_H = CELL_W * 1.4;
const GRID_TOP = 430;
const FONT = '"Nunito Variable", sans-serif';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export async function drawMonthCard(canvas: HTMLCanvasElement, data: MonthCardData): Promise<void> {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d')!;
  const covers = await loadCovers(data);
  await Promise.all(['800 90px', '600 40px'].map(size => document.fonts.load(`${size} ${FONT}`))).catch(() => undefined);

  const background = context.createLinearGradient(0, 0, 0, HEIGHT);
  background.addColorStop(0, '#fff7f3');
  background.addColorStop(1, '#ffe6df');
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const text = (value: string, x: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = 'center') => {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'middle';
    context.fillText(value, x, y);
  };

  text(format(data.month, 'MMMM yyyy'), WIDTH / 2, 200, 92, 800, '#333333');
  text('my month in books', WIDTH / 2, 285, 42, 600, '#8a6a63');
  const x = (column: number) => MARGIN + column * (CELL_W + GAP);
  ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((name, column) => text(name, x(column) + CELL_W / 2, GRID_TOP - 40, 30, 700, '#a98a83'));

  const offset = getDay(data.month);
  const length = endOfMonth(data.month).getDate();
  for (let day = 1; day <= length; day++) {
    const position = offset + day - 1;
    const left = x(position % 7);
    const top = GRID_TOP + Math.floor(position / 7) * (CELL_H + GAP);
    const books = data.days.get(day);

    context.save();
    roundedRect(context, left, top, CELL_W, CELL_H, 14);
    context.clip();
    if (!books) {
      context.fillStyle = 'rgba(255, 255, 255, 0.65)';
      context.fillRect(left, top, CELL_W, CELL_H);
      text(String(day), left + CELL_W / 2, top + CELL_H / 2, 32, 600, '#cbb3ad');
    } else {
      const [book] = books;
      const cover = covers.get(book.id);
      if (cover) {
        const scale = Math.max(CELL_W / cover.naturalWidth, CELL_H / cover.naturalHeight);
        const width = cover.naturalWidth * scale;
        const height = cover.naturalHeight * scale;
        context.drawImage(cover, left + (CELL_W - width) / 2, top + (CELL_H - height) / 2, width, height);
      } else {
        context.fillStyle = book.color;
        context.fillRect(left, top, CELL_W, CELL_H);
        text(getInitials(book.title), left + CELL_W / 2, top + CELL_H / 2, 46, 800, getTextColor(book.color));
      }
      if (books.length > 1) {
        context.beginPath();
        context.arc(left + CELL_W - 28, top + CELL_H - 28, 22, 0, Math.PI * 2);
        context.fillStyle = '#333333';
        context.fill();
        text(`+${books.length - 1}`, left + CELL_W - 28, top + CELL_H - 27, 22, 800, '#ffffff');
      }
    }
    context.restore();
  }

  const summary = [plural(data.books, 'book'), formatDuration(data.seconds), plural(data.days.size, 'day')].join('  ·  ');
  text(summary, WIDTH / 2, 1680, 52, 800, '#333333');
  text('A Book Day', WIDTH / 2, 1790, 38, 800, '#e4483f');
  text('abookday-com.web.app', WIDTH / 2, 1836, 28, 600, '#a98a83');
}

async function loadCovers(data: MonthCardData): Promise<Map<string, HTMLImageElement>> {
  const books = new Map([...data.days.values()].flatMap(list => list.slice(0, 1)).map(book => [book.id, book]));
  const covers = new Map<string, HTMLImageElement>();
  await Promise.all([...books.values()].map(async ({ id, cover_url }) => {
    if (!cover_url) return;
    const image = new Image();
    // without permission to read it, a remote image would make the card impossible to save
    if (!cover_url.startsWith('blob:')) image.crossOrigin = 'anonymous';
    image.src = cover_url;
    await image.decode().then(() => covers.set(id, image), () => undefined);
  }));
  return covers;
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}
