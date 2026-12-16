export interface MenuDraftSaveFields {
    title?: string;
    /** The whole working map; the API replaces the menu's settings with it. */
    settings?: Record<string, unknown>;
}
