/** Where "Don't ask again in this menu" of the move-in-copy dialog is kept. */
export class MoveInCopyPreference {
    public static storageKey(menuId: string): string {
        return `navigationMenus.moveInCopy.${menuId}`;
    }
}
