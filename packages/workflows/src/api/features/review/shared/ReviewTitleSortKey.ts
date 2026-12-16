export class ReviewTitleSortKey {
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
