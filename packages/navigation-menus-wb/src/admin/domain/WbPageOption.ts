/** A Website Builder page as the page picker shows it (its latest revision). */
export interface WbPageOption {
    /** The page id (never a revision id such as `abc#0002`). */
    entryId: string;
    /** `properties.sourcePage ?? entryId`: the page all its translations share. */
    rootEntryId: string;
    /** The latest revision's title. */
    title: string;
    path: string;
    language: string | null;
    /** The page has a published revision. */
    live: boolean;
}
