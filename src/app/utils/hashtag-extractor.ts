interface HashtagExtractorOptions {
    lowercase?: boolean;       // normalize ke lowercase
    unique?: boolean;          // hapus duplikat
    minLength?: number;        // filter tag terlalu pendek
    maxLength?: number;        // filter tag terlalu panjang
    stripSpecialChars?: boolean; // hapus karakter selain huruf, angka, spasi
}

class HashtagExtractor {
    constructor(private options: HashtagExtractorOptions = {}) { }

    extract(input: string): string[] {
        const {
            lowercase = false,
            unique = false,
            minLength = 1,
            maxLength = Infinity,
            stripSpecialChars = false,
        } = this.options;

        let tags = input
            .split(/[#,]/)
            .map(tag => tag.trim())
            .filter(tag => tag.length > 0);

        if (stripSpecialChars) {
            tags = tags.map(tag => tag.replace(/[^a-zA-Z0-9\s]/g, '').trim());
        }

        if (lowercase) {
            tags = tags.map(tag => tag.toLowerCase());
        }

        tags = tags.filter(tag => tag.length >= minLength && tag.length <= maxLength);

        if (unique) {
            tags = [...new Set(tags)];
        }

        return tags;
    }
}