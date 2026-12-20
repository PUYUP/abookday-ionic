import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MarkedPreloadingStrategy } from './preload-strategy';

const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./tabs/tabs.module').then(m => m.TabsPageModule)
  },
  {
    path: 'speech-entry',
    loadComponent: () => import('./pages/speech-entry/speech-entry.page').then(p => p.SpeechEntryPage),
    data: { preload: true },
  },
  {
    path: 'book-editor',
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/book-editor/book-editor.page').then(p => p.BookEditorPage),
      },
      {
        path: ':bookId',
        loadComponent: () => import('./pages/book-editor/book-editor.page').then(p => p.BookEditorPage),
      }
    ]
  },
  {
    path: 'archive',
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/archive/archive.page').then(p => p.ArchivePage),
        data: { preload: true },
      },
      {
        path: ':bookId',
        loadComponent: () => import('./pages/book-detail/book-detail.page').then(p => p.BookDetailPage),
        data: { preload: true },
      }
    ]
  },
  {
    path: 'hashtag',
    children: [
      {
        path: ':slug',
        loadComponent: () => import('./pages/hashtag-detail/hashtag-detail.page').then(p => p.HashtagDetailPage)
      }
    ]
  },
  {
    path: 'progress-editor',
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/progress-editor/progress-editor.page').then(p => p.ProgressEditorPage),
        data: { preload: true },
      },
      {
        path: ':sessionId',
        loadComponent: () => import('./pages/progress-editor/progress-editor.page').then(p => p.ProgressEditorPage),
      }
    ]
  },
  {
    path: 'u',
    children: [
      {
        path: ':userId',
        loadComponent: () => import('./pages/public-profile/public-profile.page').then(p => p.PublicProfilePage)
      }
    ]
  },
  {
    path: 'journal',
    loadComponent: () => import('./pages/journal/journal.page').then(p => p.JournalPage)
  },
  {
    path: 'stats',
    loadComponent: () => import('./pages/stats/stats.page').then(p => p.StatsPage)
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings.page').then(p => p.SettingsPage)
  },
  {
    path: 'backup',
    loadComponent: () => import('./pages/backup/backup.page').then(p => p.BackupPage),
  },
  {
    path: 'restore',
    loadComponent: () => import('./pages/restore/restore.page').then(p => p.RestorePage),
  },
  {
    path: 'select-language',
    loadComponent: () => import('./pages/select-language/select-language.page').then(p => p.SelectLanguagePage)
  }
];
@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: MarkedPreloadingStrategy })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
