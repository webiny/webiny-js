export class AllFilterValue {
    public static readonly VALUE = "all";

    public static selected(value: unknown): string {
        if (typeof value === "string" && value) {
            return value;
        }
        return AllFilterValue.VALUE;
    }

    public static isAll(value: string | undefined): boolean {
        return !value || value === AllFilterValue.VALUE;
    }
}
