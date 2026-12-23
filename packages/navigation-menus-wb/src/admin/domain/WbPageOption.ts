export interface WbPageOption {
    entryId: string;
    rootEntryId: string;
    title: string;
    path: string;
    language: string | null;
    isDraft: boolean;
    languageMismatch: boolean;
}
