import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { IonicModule, NavController } from '@ionic/angular';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { Preferences } from '@capacitor/preferences';
import { ActivatedRoute, Router } from '@angular/router';

interface Language {
  code: string;
  name: string;
}

@Component({
  selector: 'app-select-language',
  templateUrl: './select-language.page.html',
  styleUrls: ['./select-language.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    ReactiveFormsModule,
    HttpClientModule,
    MatAutocompleteModule,
    MatInputModule,
    MatFormFieldModule,
  ]
})
export class SelectLanguagePage implements OnInit {

  navCtrl: NavController = inject(NavController);
  route: ActivatedRoute = inject(ActivatedRoute);
  router: Router = inject(Router);

  languageControl = new FormControl<string | Language>('');
  allLanguages: Language[] = [];
  filteredLanguages$!: Observable<Language[]>;
  selectedLanguage: Language | null = null;
  showToolbarShadow: WritableSignal<boolean> = signal(false);

  prevPage: string | undefined = this.route.snapshot.params['prevPage'] || undefined;

  constructor(private http: HttpClient) { }

  ngOnInit() {
    this.http.get<Language[]>('/assets/ISO-639-1-language.json').subscribe(data => {
      this.allLanguages = data;

      this.filteredLanguages$ = this.languageControl.valueChanges.pipe(
        startWith(''),
        map(value => {
          const search = typeof value === 'string' ? value : value?.name ?? '';
          return this._filter(search);
        })
      );
    });
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

  private _filter(value: string): Language[] {
    const search = value.toLowerCase().trim();
    if (!search) return this.allLanguages.slice(0, 20);
    return this.allLanguages
      .filter(lang =>
        lang.name.toLowerCase().includes(search) ||
        lang.code.toLowerCase().includes(search)
      )
      .slice(0, 20);
  }

  displayFn(lang: Language | string): string {
    if (!lang) return '';
    if (typeof lang === 'string') return lang;
    return `${lang.name} (${lang.code.toUpperCase()})`;
  }

  onLanguageSelected(lang: Language) {
    this.selectedLanguage = lang;
  }

  clearSelection() {
    this.languageControl.setValue('');
    this.selectedLanguage = null;
  }

  async confirm() {
    await Preferences.set({
      key: 'appLanguage',
      value: JSON.stringify(this.selectedLanguage),
    });

    if (this.prevPage == 'home') {
      this.router.navigate(['/speech-entry'], { replaceUrl: true });
    } else {
      this.navCtrl.back();
    }
  }

}