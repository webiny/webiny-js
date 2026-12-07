/** A CMS entry as the entry picker shows it (its latest revision). */
export interface CmsEntryOption {
    /** The entry id (never a revision id such as `abc#0002`). */
    entryId: string;
    /** The latest revision's title. */
    title: string;
    /** The entry has a published revision. */
    published: boolean;
    /** The published revision's title; `null` when nothing is published. */
    publishedTitle: string | null;
}
