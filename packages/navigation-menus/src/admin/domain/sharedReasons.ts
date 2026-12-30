export interface SharedReasons {
    notAllowedToCreate: string;
    notAllowedToEdit: string;
    notAllowedToPublish: string;
    publishingNotAllowed: string;
    publishBuilding: string;
    publishFirst: string;
    notAllowedToDelete: string;
    notAllowedToRebuild: string;
    duplicating: string;
    duplicatingReadOnly: string;
    saveOrDiscardFirst: string;
    openLatestRevision: string;
    publishingNeedsSave: string;
    saving: string;
}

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
