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
  }
];
@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
