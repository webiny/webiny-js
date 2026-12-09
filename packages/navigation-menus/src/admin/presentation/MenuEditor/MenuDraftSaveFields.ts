/** The menu fields a save sends besides the tree; only the changed ones are set (Decision 9). */
export interface MenuDraftSaveFields {
    title?: string;
    /** The whole working map; the API replaces the menu's settings with it. */
    settings?: Record<string, unknown>;
}
