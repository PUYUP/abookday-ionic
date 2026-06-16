import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { Book } from 'src/app/db/models/book.model';
import { BookListFilter, BookListResponse, Hashtag, HashtagFilter, HashtagListResponse } from 'src/app/models/book.models';

export const BookActions = createActionGroup({
  source: 'Book',
  events: {
    'Load Books': props<{ params: BookListFilter }>(),
    'Load Books Success': props<{ result: BookListResponse }>(),
    'Load Books Failure': props<{ error: unknown }>(),

    'Load Books Graph': props<{ params: BookListFilter }>(),
    'Load Books Graph Success': props<{ result: BookListResponse }>(),
    'Load Books Graph Failure': props<{ error: unknown }>(),

    'Load Book By Id': props<{ id: string }>(),
    'Load Book By Id Success': props<{ result: Book | null }>(),
    'Load Book By Id Failure': props<{ error: unknown }>(),

    'Load Books By Hashtags': props<{ params: BookListFilter }>(),
    'Load Books By Hashtags Success': props<{ result: BookListResponse }>(),
    'Load Books By Hashtags Failure': props<{ error: unknown }>(),

    'Add Book': props<{ payload: Book }>(),
    'Add Book Success': props<{ result: Book | null }>(),
    'Add Book Failure': props<{ error: unknown }>(),

    'Update Book': props<{ id: string; payload: Book }>(),
    'Update Book Success': props<{ result: Book }>(),
    'Update Book Failure': props<{ error: unknown }>(),

    'Delete Book': props<{ id: string }>(),
    'Delete Book Success': props<{ id: string }>(),
    'Delete Book Failure': props<{ error: unknown }>(),

    'Find Books By Title': props<{ title: string }>(),
    'Find Books By Title Success': props<{ result: BookListResponse }>(),
    'Find Books By Title Failure': props<{ error: unknown }>(),

    'Load Unfinished Books': props<{ params: BookListFilter }>(),
    'Load Unfinished Books Success': props<{ result: BookListResponse }>(),
    'Load Unfinished Books Failure': props<{ error: unknown }>(),

    'Load Hashtags': props<{ filter: HashtagFilter }>(),
    'Load Hashtags Success': props<{ result: HashtagListResponse }>(),
    'Load Hashtags Failure': props<{ error: unknown }>(),

    'Update Hashtag By Id': props<{ id: string, name: string }>(),
    'Update Hashtag By Id Success': props<{ result: Hashtag | null }>(),
    'Update Hashtag By Id Failure': props<{ error: unknown }>(),

    'Delete Hashtag By Id': props<{ id: string }>(),
    'Delete Hashtag By Id Success': props<{ id: string }>(),
    'Delete Hashtag By Id Failure': props<{ error: unknown }>(),

    // for public profile
    'Public Load Books': props<{ userId: string; params: BookListFilter }>(),
    'Public Load Books Success': props<{ result: BookListResponse }>(),
    'Public Load Books Failure': props<{ error: unknown }>(),

    'Public Load Books Graph': props<{ userId: string; params: BookListFilter }>(),
    'Public Load Books Graph Success': props<{ result: BookListResponse }>(),
    'Public Load Books Graph Failure': props<{ error: unknown }>(),
  }
});
