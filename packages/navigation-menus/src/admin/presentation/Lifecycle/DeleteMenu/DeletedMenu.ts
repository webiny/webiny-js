/** A menu the delete dialogs just deleted: what the host's toast names. */
export class DeletedMenu {
    private constructor(
        readonly menuId: string,
        readonly title: string,
        /** The language of a deleted copy; null for an original. */
        readonly languageName: string | null
    ) {}

    static from(menuId: string, title: string, languageName: string | null): DeletedMenu {
        return new DeletedMenu(menuId, title, languageName);
    }

    /** The toast text: "<title> deleted.", for a copy "<title> (<language>) deleted.". */
    text(): string {
        if (this.languageName === null) {
            return `${this.title} deleted.`;
        }
        return `${this.title} (${this.languageName}) deleted.`;
    }
}
