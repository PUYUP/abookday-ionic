import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
    name: 'floor',
    standalone: true // Use true for modern Angular applications
})
export class FloorPipe implements PipeTransform {
    transform(value: number, precision: number = 0): number {
        if (value === null || value === undefined || isNaN(value)) {
            return value;
        }
        // Menggeser koma, melakukan floor, lalu mengembalikan koma
        const multiplier = Math.pow(10, precision);
        return Math.floor(value * multiplier) / multiplier;
    }
}