/** Shown instead of the editor while the menu is being duplicated. */
export class DuplicatingMenuText {
    public static of(title: string): string {
        return `${title} is being duplicated. It opens from the menu list once it's ready.`;
    }
}
