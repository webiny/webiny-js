const DATE_KIND = "date";
// A date placeholder without a format fails validation; the year is the common URL part.
const DATE_FORMAT = ":date:YYYY";

/** What inserting a placeholder writes into the template; a date carries the year format. */
export class PlaceholderToken {
    private constructor(private readonly value: string) {}

    /** `kind` null: a key the placeholder list does not hold, inserted as is. */
    static from(key: string, kind: string | null): PlaceholderToken {
        if (kind === DATE_KIND) {
            return new PlaceholderToken(`{${key}${DATE_FORMAT}}`);
        }
        return new PlaceholderToken(`{${key}}`);
    }

    text(): string {
        return this.value;
    }
}
