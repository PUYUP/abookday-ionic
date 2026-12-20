import { TestBed } from '@angular/core/testing';
import { BarcodeScannerComponent, isBookBarcode } from './barcode-scanner.component';

describe('BarcodeScannerComponent', () => {
  it('only accepts book barcodes', () => {
    expect(isBookBarcode('9786020633176')).toBeTrue();
    expect(isBookBarcode('8991234567890')).toBeFalse();
  });

  for (const [name, message] of [['NotAllowedError', 'Camera access is blocked'], ['NotFoundError', 'No camera was found'], ['NotReadableError', 'used by another app']]) {
    it(`explains ${name} instead of staying empty, and can try again`, async () => {
      const camera = spyOn(navigator.mediaDevices, 'getUserMedia').and.rejectWith(new DOMException('', name));
      const fixture = TestBed.createComponent(BarcodeScannerComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain(message);

      await fixture.componentInstance.start();
      expect(camera).toHaveBeenCalledTimes(2);
      // asks for the back camera
      expect((camera.calls.mostRecent().args[0]!.video as MediaTrackConstraints).facingMode).toEqual({ ideal: 'environment' });
    });
  }
});
