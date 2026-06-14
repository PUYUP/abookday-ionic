import { Injectable } from '@angular/core';
import { createClient, SupabaseClient, Session, User } from '@supabase/supabase-js';
import { environment } from 'src/environments/environment';

@Injectable({
    providedIn: 'root',
})
export class SupabaseService {
    private supabase: SupabaseClient;

    constructor() {
        this.supabase = createClient(
            environment.supabaseUrl,
            environment.supabaseKey
        );
    }

    // ─── Auth ────────────────────────────────────────────────────────────────────

    /** Daftar akun baru dengan email & password */
    signUp(email: string, password: string) {
        return this.supabase.auth.signUp({ email, password });
    }

    /** Login dengan email & password */
    signIn(email: string, password: string) {
        return this.supabase.auth.signInWithPassword({ email, password });
    }

    /** Login dengan OAuth (contoh: 'google' | 'github') */
    signInWithOAuth(provider: 'google' | 'github' | 'facebook') {
        return this.supabase.auth.signInWithOAuth({ provider });
    }

    /** Logout */
    signOut() {
        return this.supabase.auth.signOut();
    }

    /** Ambil sesi aktif saat ini */
    async getSession(): Promise<Session | null> {
        const { data } = await this.supabase.auth.getSession();
        return data.session;
    }

    /** Ambil user aktif saat ini */
    async getUser(): Promise<User | null> {
        const { data } = await this.supabase.auth.getUser();
        return data.user;
    }

    /** Getting user by id */
    async getUserById(id: string): Promise<User | null> {
        const { data: user } = await this.supabase.from('profiles').select('*').eq('id', id).single();
        return user;
    }

    /**
     * Subscribe ke perubahan status auth.
     * Kembalikan fungsi unsubscribe untuk dipakai di ngOnDestroy.
     *
     * @example
     * private authSub = this.supabaseService.onAuthStateChange(
     *   (event, session) => { ... }
     * );
     * ngOnDestroy() { this.authSub.unsubscribe(); }
     */
    onAuthStateChange(
        callback: (event: string, session: Session | null) => void
    ) {
        const { data } = this.supabase.auth.onAuthStateChange(callback);
        return data.subscription;
    }

    // ─── Storage ──────────────────────────────────────────────────────────────────

    /**
     * Upload file ke Supabase Storage.
     *
     * @example
     * this.supabaseService.uploadFile('avatars', 'user-1.png', file)
     */
    uploadFile(bucket: string, path: string, file: File) {
        return this.supabase.storage.from(bucket).upload(path, file, {
            cacheControl: '3600',
            upsert: true,
        });
    }

    /**
     * Ambil public URL sebuah file.
     *
     * @example
     * const { publicUrl } = this.supabaseService.getPublicUrl('avatars', 'user-1.png');
     */
    getPublicUrl(bucket: string, path: string) {
        return this.supabase.storage.from(bucket).getPublicUrl(path);
    }

    /**
     * Hapus file dari Storage.
     *
     * @example
     * this.supabaseService.removeFile('avatars', ['user-1.png'])
     */
    removeFile(bucket: string, paths: string[]) {
        return this.supabase.storage.from(bucket).remove(paths);
    }

    // ─── Raw client ───────────────────────────────────────────────────────────────

    /** Akses langsung ke Supabase client untuk use-case lanjutan */
    get client(): SupabaseClient {
        return this.supabase;
    }
}