/** The "All" option of a list filter: picking it clears its filter key. */
export class AllFilterValue {
    public static readonly VALUE = "all";

    /** A form `beforeChange`: "All" (or nothing) clears the key, any other value is kept. */
    public static clear(value: string | undefined, cb: (value: string | undefined) => void): void {
        cb(!value || value === AllFilterValue.VALUE ? undefined : value);
    }
}
