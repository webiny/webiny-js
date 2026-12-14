/** The storage id of a menu sync state record. */
export class SyncStateRecordId {
    private constructor(private readonly id: string) {}

    static from(menuId: string): SyncStateRecordId {
        return new SyncStateRecordId(`y-${menuId}`);
    }

    toString(): string {
        return this.id;
    }
}
