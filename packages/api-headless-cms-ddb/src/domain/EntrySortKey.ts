import { zeroPad } from "@webiny/utils";

/* One item in an entry's partition: a revision, or a copy of the latest or the published one. */
export class EntrySortKey {
    private static readonly REVISION_PREFIX = "REV#";

    private constructor(private readonly value: string) {}

    /* Every entry has exactly one. */
    static latest(): EntrySortKey {
        return new EntrySortKey("L");
    }

    static published(): EntrySortKey {
        return new EntrySortKey("P");
    }

    /* `REV#0001` */
    static revision(version: number): EntrySortKey {
        return new EntrySortKey(`${EntrySortKey.REVISION_PREFIX}${zeroPad(version)}`);
    }

    static isRevision(value: string): boolean {
        return value.startsWith(EntrySortKey.REVISION_PREFIX);
    }

    matches(value: string): boolean {
        return this.value === value;
    }

    toString(): string {
        return this.value;
    }
}
