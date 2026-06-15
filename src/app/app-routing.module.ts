import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./tabs/tabs.module').then(m => m.TabsPageModule)
  },
  {
    path: 'speech-entry',
    loadComponent: () => import('./pages/speech-entry/speech-entry.page').then(p => p.SpeechEntryPage),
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
        loadComponent: () => import('./pages/archive/archive.page').then(p => p.ArchivePage)
      },
      {
        path: ':bookId',
        loadComponent: () => import('./pages/book-detail/book-detail.page').then(p => p.BookDetailPage)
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
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
