/** The storage id of a menu group record. */
export class GroupRecordId {
    private constructor(private readonly id: string) {}

    static from(groupId: string): GroupRecordId {
        return new GroupRecordId(`g-${groupId}`);
    }

    toString(): string {
        return this.id;
    }
}
