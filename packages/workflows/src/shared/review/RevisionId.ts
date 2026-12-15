export class RevisionId {
    private constructor(private readonly value: string) {}

    static from(value: string): RevisionId {
        return new RevisionId(value);
    }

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
