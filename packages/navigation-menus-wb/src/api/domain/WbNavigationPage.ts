export interface WbNavigationPage {
    entryId: string;
    rootEntryId: string;
    title: string;
    path: string | null;
    language: string | null;
    isDraft: boolean;
    languageMismatch: boolean;
}
