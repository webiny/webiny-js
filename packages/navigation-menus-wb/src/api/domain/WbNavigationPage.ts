/** A Website Builder page as the navigation menus page picker shows it. */
export interface WbNavigationPage {
    entryId: string;
    // `properties.sourcePage`, else (also when empty) `entryId`: shared by all translations.
    rootEntryId: string;
    /** The published revision's title; the latest revision's when the page is a draft. */
    title: string;
    /** The published revision's path; the latest revision's when the page is a draft. */
    path: string | null;
    language: string | null;
    /** The page has no published revision: the build treats it as not live. */
    isDraft: boolean;
    /** A language was asked for and the page is in another one. */
    languageMismatch: boolean;
}
