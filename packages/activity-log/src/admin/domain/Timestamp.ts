/**
 * A record's time, as the API sends it: an ISO string. One that doesn't parse is shown as it came,
 * rather than as "Invalid Date".
 */
export class Timestamp {
    private constructor(
        private readonly iso: string,
        private readonly date: Date | null
    ) {}

    static of(iso: string): Timestamp {
        const date = new Date(iso);

        if (Number.isNaN(date.getTime())) {
            return new Timestamp(iso, null);
        }

        return new Timestamp(iso, date);
    }

    isValid(): boolean {
        return this.date !== null;
    }

    /** Date and time in the reader's locale. */
    exact(): string {
        if (!this.date) {
            return this.iso;
        }

        return this.date.toLocaleString();
    }

    /**
     * From this time to `later`, or only `later` when this one adds nothing: the same instant, or a
     * time that doesn't parse.
     */
    exactUntil(later: Timestamp): string {
        if (!this.isValid() || this.iso === later.iso) {
            return later.exact();
        }

        return `${this.exact()} — ${later.exact()}`;
    }

    /** Clock time alone, for a ledger column where the row already establishes the date. */
    clock(): string {
        if (!this.date) {
            return this.iso;
        }

        return this.date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    }

    /** Clock time to the second, for telling apart saves made within the same minute. */
    preciseClock(): string {
        if (!this.date) {
            return this.iso;
        }

        return this.date.toLocaleTimeString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        });
    }

    toString(): string {
        return this.iso;
    }
}
