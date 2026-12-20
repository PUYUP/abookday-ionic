import { SupabaseClient } from '@supabase/supabase-js';

export const PUBLIC_COVER_BUCKET = 'book-covers';
export const PRIVATE_COVER_BUCKET = 'book-covers-private';

const PRIVATE_MARKER = `/object/authenticated/${PRIVATE_COVER_BUCKET}/`;

/** Covers of private books can only be downloaded by their signed-in owner, not used as an image URL. */
export function isPrivateCoverUrl(url: string | null | undefined): boolean {
    return !!url?.includes(PRIVATE_MARKER);
}

export function getCoverUrl(client: SupabaseClient, bucket: string, path: string, version: string): string {
    let url = client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    if (bucket === PRIVATE_COVER_BUCKET) url = url.replace('/object/public/', '/object/authenticated/');
    return `${url}?v=${encodeURIComponent(version)}`;
}

export async function downloadCover(client: SupabaseClient, url: string): Promise<Blob> {
    if (isPrivateCoverUrl(url)) {
        const path = decodeURIComponent(url.split(PRIVATE_MARKER)[1].split('?')[0]);
        const { data, error } = await client.storage.from(PRIVATE_COVER_BUCKET).download(path);
        if (error) throw error;
        return data;
    }
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.blob();
}
