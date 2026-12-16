/** The "All" option of a list filter: picking it clears its filter key. */
export class AllFilterValue {
    public static readonly VALUE = "all";

    /** The option a filter shows for its list filter value: "All" when the key is not set. */
    public static selected(value: unknown): string {
        if (typeof value === "string" && value) {
            return value;
        }
        return AllFilterValue.VALUE;
    }

    /** "All" (or nothing) clears the filter key, any other value sets it. */
    public static isAll(value: string | undefined): boolean {
        return !value || value === AllFilterValue.VALUE;
    }
}
