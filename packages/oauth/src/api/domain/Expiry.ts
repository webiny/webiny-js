/** When a stored record stops counting. A record without one never expires. */
export class Expiry {
    private constructor(private readonly expiresAt: number | null) {}

    /** `expiresAt` in ms, as storage holds it; anything but a number means "never". */
    static at(expiresAt: number | null | undefined): Expiry {
        return new Expiry(typeof expiresAt === "number" ? expiresAt : null);
    }

    /** Whether the record no longer counts at `now` (ms). */
    hasPassed(now: number): boolean {
        if (this.expiresAt === null) {
            return false;
        }
        return this.expiresAt <= now;
    }
}
