import { Component, signal, WritableSignal } from '@angular/core';
import { SpeechRecognition } from "@capacitor-community/speech-recognition";

@Component({
  selector: 'app-tab3',
  templateUrl: 'tab3.page.html',
  styleUrls: ['tab3.page.scss'],
  standalone: false,
})
export class Tab3Page {

  speechResult: WritableSignal<string> = signal('');
  isListening: WritableSignal<boolean> = signal(false);

  constructor() { }

  async start() {
    // #1. availability
    const { available } = await SpeechRecognition.available();
    if (!available) {
      return;
    }

    // #2. permission
    const { speechRecognition } = await SpeechRecognition.requestPermissions();
    if (speechRecognition === 'denied') {
      return;
    }

    SpeechRecognition.start({
      language: "id-ID",
      maxResults: 5,
      partialResults: true,
      popup: false,
    });

    // listen to partial results
    SpeechRecognition.addListener("partialResults", (data: any) => {
      this.speechResult.set(data.matches[data.matches.length - 1]);
    });

    // listening state
    SpeechRecognition.addListener("listeningState", (data: any) => {
      this.isListening.set(data.status === 'started');
    });
  }

  async stop() {
    SpeechRecognition.stop();
    this.isListening.set(false);
  }

  /** Destroyed */
  ngOnDestroy() {
    this.stop();
    SpeechRecognition.removeAllListeners();
    this.speechResult.set('');
    this.isListening.set(false);
  }

}
