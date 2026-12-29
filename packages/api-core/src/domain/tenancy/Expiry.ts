/* When a record expires, if ever. */
export class Expiry {
    private constructor(private readonly expiresAt: Date | null) {}

    /* `null` never expires. */
    static from(expiresAt: string | Date | null): Expiry {
        return new Expiry(expiresAt === null ? null : new Date(expiresAt));
    }

    hasPassed(now: Date): boolean {
        return this.expiresAt !== null && this.expiresAt <= now;
    }

    toDate(): Date | null {
        return this.expiresAt;
    }

    toISOString(): string | null {
        return this.expiresAt === null ? null : this.expiresAt.toISOString();
    }
}
