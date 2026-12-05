/** Where "Don't ask again in this menu" of the move-in-copy dialog is kept (Decision 10). */
export const moveInCopyStorageKey = (menuId: string): string =>
    `navigationMenus.moveInCopy.${menuId}`;
