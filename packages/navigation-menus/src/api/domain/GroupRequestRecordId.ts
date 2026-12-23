export class GroupRequestRecordId {
    private constructor(private readonly id: string) {}

    static from(groupKey: string): GroupRequestRecordId {
        return new GroupRequestRecordId(`r-${groupKey}`);
    }

    toString(): string {
        return this.id;
    }
}
