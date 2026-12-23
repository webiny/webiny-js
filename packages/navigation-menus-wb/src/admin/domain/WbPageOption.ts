/** A Website Builder page as the page picker shows it. */
export interface WbPageOption {
    /** The page id (never a revision id such as `abc#0002`). */
    entryId: string;
    // `properties.sourcePage`, else (also when empty) `entryId`: shared by all translations.
    rootEntryId: string;
    /** The published revision's title; the latest revision's when the page is a draft. */
    title: string;
    path: string;
    language: string | null;
    /** The page has no published revision. */
    isDraft: boolean;
    /** The page is in another language than the menu. */
    languageMismatch: boolean;
}
