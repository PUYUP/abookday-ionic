/**
 * colorUtils.ts
 * Utilitas prediksi warna teks berdasarkan background — berbasis standar WCAG 2.1
 */

// ─── Types ────────────────────────────────────────────────────────────────────

/** Format warna hex: #rrggbb atau #rgb */
export type HexColor = `#${string}`;

/** Pilihan tema teks — hitam atau putih */
export type TextTheme = "#000000" | "#ffffff";

/** Hasil lengkap analisis kontras warna */
export interface ContrastResult {
    /** Warna background yang dianalisis */
    background: HexColor;
    /** Warna teks yang direkomendasikan */
    textColor: HexColor;
    /** Tema teks (dark/light) */
    theme: "dark" | "light";
    /** Relative luminance background (0–1) */
    luminance: number;
    /** Rasio kontras antara teks dan background (1–21) */
    contrastRatio: number;
    /** Lulus WCAG AA normal text (≥ 4.5:1) */
    wcagAA: boolean;
    /** Lulus WCAG AA large text (≥ 3:1) */
    wcagAALarge: boolean;
    /** Lulus WCAG AAA normal text (≥ 7:1) */
    wcagAAA: boolean;
    /** Lulus WCAG AAA large text (≥ 4.5:1) */
    wcagAAALarge: boolean;
}

/** Opsi untuk fungsi getTextColor */
export interface TextColorOptions {
    /**
     * Kandidat warna teks yang boleh dipilih.
     * Default: ['#000000', '#ffffff']
     */
    candidates?: HexColor[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Normalisasi hex string menjadi format 6 digit lowercase tanpa '#'.
 * Mendukung format: #rgb, #rrggbb, rgb, rrggbb
 *
 * @throws {Error} jika format tidak valid
 */
export function normalizeHex(hex: string): string {
    const cleaned = hex.replace(/^#/, "").toLowerCase();

    if (cleaned.length === 3) {
        return cleaned
            .split("")
            .map((c) => c + c)
            .join("");
    }

    if (cleaned.length === 6) {
        return cleaned;
    }

    throw new Error(
        `Format hex tidak valid: "${hex}". Gunakan format #rgb atau #rrggbb.`
    );
}

/**
 * Validasi apakah string adalah hex warna yang valid.
 */
export function isValidHex(hex: string): hex is HexColor {
    return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex);
}

// ─── Core Functions ───────────────────────────────────────────────────────────

/**
 * Menghitung relative luminance sebuah warna berdasarkan WCAG 2.1.
 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 *
 * @param hex - Warna dalam format hex (#rrggbb atau #rgb)
 * @returns Nilai luminance antara 0 (hitam) dan 1 (putih)
 */
export function getLuminance(hex: string): number {
    const normalized = normalizeHex(hex);

    const [r, g, b] = [0, 2, 4].map((offset) => {
        const channelValue = parseInt(normalized.slice(offset, offset + 2), 16) / 255;
        return channelValue <= 0.03928
            ? channelValue / 12.92
            : Math.pow((channelValue + 0.055) / 1.055, 2.4);
    }) as [number, number, number];

    // Bobot sesuai sensitivitas mata manusia: hijau > merah > biru
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Menghitung rasio kontras antara dua warna berdasarkan WCAG 2.1.
 * https://www.w3.org/TR/WCAG21/#dfn-contrast-ratio
 *
 * @param hex1 - Warna pertama
 * @param hex2 - Warna kedua
 * @returns Rasio kontras antara 1:1 dan 21:1
 */
export function getContrastRatio(hex1: string, hex2: string): number {
    const lum1 = getLuminance(hex1);
    const lum2 = getLuminance(hex2);
    const lighter = Math.max(lum1, lum2);
    const darker = Math.min(lum1, lum2);
    return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Memprediksi warna teks (hitam atau putih) yang paling terbaca
 * di atas warna background tertentu.
 *
 * Menggunakan threshold luminance 0.179 — titik di mana kontras
 * hitam vs putih seimbang.
 *
 * @param bgHex - Warna background dalam format hex
 * @param options - Opsi tambahan (kandidat warna kustom)
 * @returns Warna teks yang direkomendasikan
 *
 * @example
 * getTextColor('#000000') // → '#ffffff'
 * getTextColor('#ffffff') // → '#000000'
 * getTextColor('#ff0000') // → '#ffffff'
 * getTextColor('#ffff00') // → '#000000'
 */
export function getTextColor(
    bgHex: string,
    options: TextColorOptions = {}
): HexColor {
    const { candidates = ["#000000", "#ffffff"] } = options;

    if (candidates.length === 0) {
        throw new Error("candidates tidak boleh kosong.");
    }

    // Jika hanya dua kandidat standar, gunakan threshold cepat
    const isDefaultCandidates =
        candidates.length === 2 &&
        candidates.includes("#000000") &&
        candidates.includes("#ffffff");

    if (isDefaultCandidates) {
        return getLuminance(bgHex) > 0.179 ? "#000000" : "#ffffff";
    }

    // Pilih kandidat dengan rasio kontras tertinggi
    return candidates.reduce<HexColor>(
        (best, candidate) => {
            const current = getContrastRatio(bgHex, candidate);
            const bestRatio = getContrastRatio(bgHex, best);
            return current > bestRatio ? (candidate as HexColor) : best;
        },
        candidates[0] as HexColor
    );
}

/**
 * Menganalisis kontras warna secara lengkap dan mengembalikan
 * semua informasi relevan termasuk status kelulusan WCAG.
 *
 * @param bgHex - Warna background dalam format hex
 * @param options - Opsi tambahan (kandidat warna kustom)
 * @returns Objek ContrastResult dengan detail lengkap
 *
 * @example
 * const result = analyzeContrast('#1a1a2e');
 * console.log(result.textColor);     // '#ffffff'
 * console.log(result.contrastRatio); // 17.1
 * console.log(result.wcagAAA);       // true
 */
export function analyzeContrast(
    bgHex: string,
    options: TextColorOptions = {}
): ContrastResult {
    const textColor = getTextColor(bgHex, options);
    const luminance = getLuminance(bgHex);
    const ratio = getContrastRatio(bgHex, textColor);

    return {
        background: bgHex as HexColor,
        textColor,
        theme: textColor === "#000000" ? "dark" : "light",
        luminance: Math.round(luminance * 1000) / 1000,
        contrastRatio: Math.round(ratio * 100) / 100,
        wcagAA: ratio >= 4.5,
        wcagAALarge: ratio >= 3,
        wcagAAA: ratio >= 7,
        wcagAAALarge: ratio >= 4.5,
    };
}

/**
 * Menganalisis banyak warna sekaligus (batch).
 *
 * @param hexColors - Array warna background
 * @param options - Opsi tambahan
 * @returns Array ContrastResult
 *
 * @example
 * const results = analyzeContrastBatch(['#000', '#fff', '#ff5722']);
 */
export function analyzeContrastBatch(
    hexColors: string[],
    options: TextColorOptions = {}
): ContrastResult[] {
    return hexColors.map((hex) => analyzeContrast(hex, options));
}

// ─── Default Export ───────────────────────────────────────────────────────────

const colorUtils = {
    normalizeHex,
    isValidHex,
    getLuminance,
    getContrastRatio,
    getTextColor,
    analyzeContrast,
    analyzeContrastBatch,
};

export default colorUtils;