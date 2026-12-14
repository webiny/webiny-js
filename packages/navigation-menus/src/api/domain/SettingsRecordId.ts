/** The storage id of a menu settings record. */
export class SettingsRecordId {
    private constructor(private readonly id: string) {}

    static from(menuId: string): SettingsRecordId {
        return new SettingsRecordId(`s-${menuId}`);
    }

    toString(): string {
        return this.id;
    }
}
