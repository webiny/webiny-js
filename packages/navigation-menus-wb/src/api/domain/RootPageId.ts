// The page all translations of a page share: its source page, else itself.
export class RootPageId {
    private constructor(private readonly value: string) {}

    static from(entryId: string, sourcePage: unknown): RootPageId {
        if (typeof sourcePage === "string" && sourcePage !== "") {
            return new RootPageId(sourcePage);
        }
        return new RootPageId(entryId);
    }

    toString(): string {
        return this.value;
    }
}
