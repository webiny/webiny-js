export class DeletedMenu {
    private constructor(
        readonly menuId: string,
        readonly title: string,
        readonly languageName: string | null
    ) {}

    static from(menuId: string, title: string, languageName: string | null): DeletedMenu {
        return new DeletedMenu(menuId, title, languageName);
    }

    text(): string {
        if (this.languageName === null) {
            return `${this.title} deleted.`;
        }
        return `${this.title} (${this.languageName}) deleted.`;
    }
}
