import { CommonModule } from '@angular/common';
import {
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  WritableSignal,
  inject,
  signal,
} from '@angular/core';
import { RouterModule } from '@angular/router';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { Capacitor } from '@capacitor/core';
import { IonicModule, IonModal, ModalController, NavController } from '@ionic/angular';

@Component({
  selector: 'app-speech-entry',
  templateUrl: './speech-entry.page.html',
  styleUrls: ['./speech-entry.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    RouterModule,
  ],
})
export class SpeechEntryPage implements OnInit, OnDestroy {
  @ViewChild('bookSimilarityModal') bookSimilarityModal!: IonModal;

  navCtrl = inject(NavController);
  modalCtrl = inject(ModalController);

  speechResult: WritableSignal<string> = signal('');
  isListening: WritableSignal<boolean> = signal(false);

  private webRecognition: any = null;
  private isUsingWebSpeech = false;

  constructor() { }

  ngOnInit() { }

  ionViewDidEnter() {
    // this.initializeRecognition();
  }

  /**
   * Main recognition initialization
   */
  async initializeRecognition() {
    try {
      if (!Capacitor.isNativePlatform()) {
        this.initializeWebSpeechRecognition();
        return;
      }

      const { available } = await SpeechRecognition.available();
      if (!available) {
        this.navCtrl.back();
      }

      const { speechRecognition } =
        await SpeechRecognition.checkPermissions();

      if (speechRecognition !== 'granted') {
        const permission =
          await SpeechRecognition.requestPermissions();

        if (permission.speechRecognition !== 'granted') {
          this.initializeWebSpeechRecognition();
          return;
        }
      }

      await SpeechRecognition.start({
        language: 'id-ID',
        maxResults: 5,
        partialResults: true,
        popup: false,
      });

      SpeechRecognition.addListener(
        'partialResults',
        (data: any) => {
          if (data.matches?.length) {
            this.speechResult.set(
              data.matches[data.matches.length - 1]
            );
          }
        }
      );

      SpeechRecognition.addListener(
        'listeningState',
        (data: any) => {
          this.isListening.set(
            data.status === 'started'
          );
        }
      );
    } catch (error) {
      console.error('Capacitor SpeechRecognition failed:', error);
      this.initializeWebSpeechRecognition();
    }
  }

  /**
   * Web Speech API fallback
   */
  private initializeWebSpeechRecognition() {
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      console.error(
        'Web Speech API is not supported'
      );
      this.navCtrl.back();
      return;
    }

    this.isUsingWebSpeech = true;

    const recognition = new SpeechRecognitionAPI();

    recognition.lang = 'id-ID';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;

    recognition.onstart = () => {
      console.log('Web Speech started');
      this.isListening.set(true);
    };

    recognition.onresult = (event: any) => {
      let transcript = '';

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        transcript += event.results[i][0].transcript;
      }

      this.speechResult.set(transcript.trim());
    };

    recognition.onerror = (event: any) => {
      console.error('Web Speech error:', event);

      this.isListening.set(false);
    };

    recognition.onend = () => {
      console.log('Web Speech ended');
      this.isListening.set(false);
    };

    recognition.start();

    this.webRecognition = recognition;
  }

  /**
   * Stop recognition
   */
  async stopRecognition() {
    try {
      if (this.isUsingWebSpeech) {
        this.webRecognition?.stop();
      } else {
        await SpeechRecognition.stop();
      }
    } catch (error) {
      console.error(error);
    }

    this.isListening.set(false);
  }

  /**
   * Remove all listeners
   */
  async removeAllListeners() {
    try {
      if (!this.isUsingWebSpeech) {
        await SpeechRecognition.removeAllListeners();
      }
    } catch (error) {
      console.error(error);
    }

    if (this.webRecognition) {
      this.webRecognition.onstart = null;
      this.webRecognition.onresult = null;
      this.webRecognition.onerror = null;
      this.webRecognition.onend = null;
    }
  }

  /**
   * Back
   */
  back() {
    this.navCtrl.back();
  }

  /**
   * Reset
   */
  async reset() {
    await this.stopRecognition();
    await this.removeAllListeners();

    this.speechResult.set('');
    this.isListening.set(false);

    this.webRecognition = null;
    this.isUsingWebSpeech = false;
  }

  /**
   * Restart recognition
   */
  async restart() {
    await this.reset();
    await this.initializeRecognition();
  }

  /**
   * Confirm speech
   */
  async confirm() {
    // await this.stopRecognition();
    // console.log('Final result:', this.speechResult());

    this.bookSimilarityModal.present();
  }

  ngOnDestroy() {
    this.reset();
  }
}