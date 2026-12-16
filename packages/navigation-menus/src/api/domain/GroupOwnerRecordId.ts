/** The storage id of a group owner record. */
export class GroupOwnerRecordId {
    private constructor(private readonly id: string) {}

    static from(groupKey: string): GroupOwnerRecordId {
        return new GroupOwnerRecordId(`o-${groupKey}`);
    }

    toString(): string {
        return this.id;
    }
}
