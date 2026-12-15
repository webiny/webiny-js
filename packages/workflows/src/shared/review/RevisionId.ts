/*
 * A CMS or Website Builder revision id, `<id>#<version>`. The target id is the part before the `#`.
 * Not `parseIdentifier`: it returns NaN for `a#x` and throws for `a#0`.
 */
export class RevisionId {
    private constructor(private readonly value: string) {}

    static from(value: string): RevisionId {
        return new RevisionId(value);
    }

    /*
     * Whether a revision id is `<entryId>#<version>` with a non-empty entry id and a numeric version
     * of at least 1 (R107). Every resolver that takes a revision id checks it before
     * `parseIdentifier`, which throws on some malformed ids and passes others through.
     */
    static isValid(value: string): boolean {
        const parts = value.split("#");
        if (parts.length !== 2) {
            return false;
        }
        const [entryId, version] = parts;
        return entryId.length > 0 && /^\d+$/.test(version) && Number(version) >= 1;
    }

    get targetId(): string {
        const index = this.value.indexOf("#");
        if (index === -1) {
            return this.value;
        }
        return this.value.slice(0, index);
    }

    /*
     * The version without leading zeros; `null` without a numeric one.
     */
    displayNumber(): string | null {
        const index = this.value.indexOf("#");
        if (index === -1) {
            return null;
        }
        const versionText = this.value.slice(index + 1);
        const version = Number(versionText);
        if (!Number.isFinite(version)) {
            return null;
        }
        return String(version);
    }
}
