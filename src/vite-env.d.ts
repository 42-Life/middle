/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_MIDDLE_SUPABASE_URL?: string;
    readonly VITE_MIDDLE_SUPABASE_KEY?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}