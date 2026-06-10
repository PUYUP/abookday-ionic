import { Pipe, PipeTransform } from '@angular/core';
import { getTextColor } from '../utils/color-luminance';

@Pipe({
  name: 'getTextColor'
})
export class GetTextColorPipe implements PipeTransform {

  transform(value: string, ...args: unknown[]): string {
    return getTextColor(value);
  }

}
