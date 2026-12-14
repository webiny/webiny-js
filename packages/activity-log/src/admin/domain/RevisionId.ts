/**
 * A revision id such as `abc#0004`, and what the timeline calls it.
 *
 * The panel names the same revision in three places (the band above its saves, the filter option,
 * the chip of an applied filter), so all three take the name from here.
 */
export class RevisionId {
    private static readonly VERSION = /#(\d+)$/;

    private constructor(
        readonly id: string,
        readonly version: number | null
    ) {}

    /** A revision id not in that shape has no version: showing nothing beats showing "vNaN". */
    static from(id: string): RevisionId {
        const match = id.match(RevisionId.VERSION);

        if (!match) {
            return new RevisionId(id, null);
        }

        const version = Number.parseInt(match[1]!, 10);

        if (!Number.isFinite(version)) {
            return new RevisionId(id, null);
        }

        return new RevisionId(id, version);
    }

    /** "Revision 4", or the raw id when it has no version. */
    label(): string {
        if (this.version === null) {
            return this.id;
        }

        return `Revision ${this.version}`;
    }

    /**
     * Newest first by version. A revision without a version sorts last: there is no number to place
     * it by.
     */
    compareNewestFirst(other: RevisionId): number {
        if (this.version === null && other.version === null) {
            return 0;
        }
        if (this.version === null) {
            return 1;
        }
        if (other.version === null) {
            return -1;
        }

        return other.version - this.version;
    }
}
