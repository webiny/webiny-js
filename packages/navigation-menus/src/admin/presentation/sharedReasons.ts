export interface SharedReasons {
    notAllowedToCreate: string;
    notAllowedToEdit: string;
    /** The Publish button's reason. */
    notAllowedToPublish: string;
    /** Why the publishing sync modes are off without the publish permission (answer 120). */
    publishingNotAllowed: string;
    notAllowedToDelete: string;
    notAllowedToRebuild: string;
    /** A list action, a drawer action or a write answered `NavigationMenus/Menu/Duplicating`. */
    duplicating: string;
    /** Why the editor of a duplicating group is read-only (Decision 17). */
    duplicatingReadOnly: string;
    /** A sync write or restore would make the editor's next Save stale (7e Decision 6). */
    saveOrDiscardFirst: string;
    /** Why a publishing mode can't be picked while the host has unsaved changes (Decision 7). */
    publishingNeedsSave: string;
    /** The editor saves: the drawers' writes wait (they portal out of the inert content). */
    saving: string;
}

/** The texts the menu list, the editor and the drawers share; one text per rule. */
export const SHARED_REASONS: SharedReasons = {
    notAllowedToCreate: "You are not allowed to create menus.",
    notAllowedToEdit: "You are not allowed to edit menus.",
    notAllowedToPublish: "You are not allowed to publish menus.",
    publishingNotAllowed: "You can't publish menus, so publishing modes are off.",
    notAllowedToDelete: "You are not allowed to delete menus.",
    notAllowedToRebuild: "You are not allowed to rebuild menus.",
    // Placeholder (7e Decision 12).
    duplicating: "This menu is still being duplicated.",
    duplicatingReadOnly:
        "This menu is being duplicated. You can edit it when duplication finishes.",
    // Placeholder (7e Decision 6).
    saveOrDiscardFirst: "Save or discard your changes first.",
    publishingNeedsSave: "Publishing modes need your changes saved first.",
    // Placeholder.
    saving: "Wait for the save to finish."
};
