import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";

type UnknownRecord = Record<string, unknown>;

// Where a list call stopped, by value rather than by position: the sort it was read in, the sort
// value of the last row it examined (`lastChangedOn`, or the title sort key) and the ids of every
// row examined at exactly that value. The next call resumes at that value and leaves those ids
// out, so a row that leaves the list in between never shifts the rest and no row is skipped. A
// cursor is valid only with the sort it was made with.
export class ReviewListCursor {
    private static readonly SORTS: readonly ReviewListSort[] = [
        "lastChangedOn_ASC",
        "lastChangedOn_DESC",
        "title_ASC",
        "title_DESC"
    ];

    private constructor(
        public readonly sort: ReviewListSort,
        public readonly value: string,
        public readonly ids: string[]
    ) {}

    static create(sort: ReviewListSort, value: string, ids: string[]): ReviewListCursor {
        return new ReviewListCursor(sort, value, ids);
    }

    // `null` for anything `encode` did not produce. A title sort value can be empty (an empty
    // title); a `lastChangedOn` value cannot.
    static decode(value: string): ReviewListCursor | null {
        let parsed: unknown;
        try {
            parsed = JSON.parse(Buffer.from(value, "base64").toString("utf8"));
        } catch {
            return null;
        }
        if (!ReviewListCursor.isRecord(parsed)) {
            return null;
        }
        const { sort, value: sortValue, ids } = parsed;
        if (
            !ReviewListCursor.isSort(sort) ||
            typeof sortValue !== "string" ||
            !ReviewListCursor.isStringArray(ids)
        ) {
            return null;
        }
        if (!sortValue && sort.startsWith("lastChangedOn")) {
            return null;
        }
        return new ReviewListCursor(sort, sortValue, [...ids]);
    }

    // Opaque to clients: base64 of JSON `{ sort, value, ids }`.
    encode(): string {
        const json = JSON.stringify({ sort: this.sort, value: this.value, ids: this.ids });
        return Buffer.from(json, "utf8").toString("base64");
    }

    private static isRecord(value: unknown): value is UnknownRecord {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    private static isStringArray(value: unknown): value is string[] {
        return Array.isArray(value) && value.every(item => typeof item === "string");
    }

    private static isSort(value: unknown): value is ReviewListSort {
        return (
            typeof value === "string" &&
            (ReviewListCursor.SORTS as readonly string[]).includes(value)
        );
    }
}
