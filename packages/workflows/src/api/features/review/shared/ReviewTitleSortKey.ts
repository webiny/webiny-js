// The storage-only title sort key of a review: the trimmed, lower-cased title as hex of its UTF-8
// bytes. Hex keeps the key one token on OpenSearch, whose `_gte` / `_lte` on a text field compare
// analyzed tokens, and compares the same everywhere. Never part of `ReviewData`.
export class ReviewTitleSortKey {
    // Hex characters kept: 100 bytes. Under OpenSearch's 255-character token limit, so the key stays
    // one term; longer titles tie, which the list cursor handles like any other tie.
    private static readonly MAX_KEY_LENGTH = 200;

    private constructor(private readonly key: string) {}

    static from(title: string): ReviewTitleSortKey {
        const key = Buffer.from(title.trim().toLocaleLowerCase(), "utf8")
            .toString("hex")
            .slice(0, ReviewTitleSortKey.MAX_KEY_LENGTH);
        return new ReviewTitleSortKey(key);
    }

    toString(): string {
        return this.key;
    }
}
