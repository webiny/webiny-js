export interface SharedReasons {
    notAllowedToCreate: string;
    notAllowedToEdit: string;
    /** The Publish button's reason. */
    notAllowedToPublish: string;
    publishingNotAllowed: string;
    publishBuilding: string;
    // Nothing published: a build has nothing to build.
    publishFirst: string;
    notAllowedToDelete: string;
    notAllowedToRebuild: string;
    /** A list action, a drawer action or a write answered `NavigationMenus/Menu/Duplicating`. */
    duplicating: string;
    duplicatingReadOnly: string;
    saveOrDiscardFirst: string;
    /** An older revision is open: the actions on the whole menu or its nodes are off. */
    openLatestRevision: string;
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
    publishBuilding: "A build is running. Publish when it finishes.",
    publishFirst: "Publish the menu first.",
    notAllowedToDelete: "You are not allowed to delete menus.",
    notAllowedToRebuild: "You are not allowed to rebuild menus.",
    duplicating: "This menu is still being duplicated.",
    duplicatingReadOnly:
        "This menu is being duplicated. You can edit it when duplication finishes.",
    openLatestRevision: "Open the latest revision to use this.",
    saveOrDiscardFirst: "Save or discard your changes first.",
    publishingNeedsSave: "Publishing modes need your changes saved first.",
    saving: "Wait for the save to finish."
};
