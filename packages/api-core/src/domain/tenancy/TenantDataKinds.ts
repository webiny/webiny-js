import type { TenantDataKind } from "./TenantDataKind.js";

/* The kinds of data a storage can read or write. */
export class TenantDataKinds {
    private constructor(private readonly kinds: TenantDataKind[]) {}

    static from(kinds: TenantDataKind[]): TenantDataKinds {
        return new TenantDataKinds(kinds);
    }

    isEmpty(): boolean {
        return this.kinds.length === 0;
    }

    has(kind: TenantDataKind): boolean {
        return this.kinds.some(own => own.equals(kind));
    }

    missingFrom(other: TenantDataKinds): TenantDataKinds {
        return new TenantDataKinds(this.kinds.filter(kind => !other.has(kind)));
    }

    withoutOptional(): TenantDataKinds {
        return new TenantDataKinds(this.kinds.filter(kind => !kind.isOptional));
    }

    ids(): string[] {
        return this.kinds.map(kind => kind.id);
    }

    /* For messages about what a storage can't read or write. */
    describe(): string {
        return this.isEmpty() ? "any data" : this.kinds.map(kind => kind.label).join(", ");
    }

    inCopyOrder(): TenantDataKind[] {
        const ordered: TenantDataKind[] = [];
        let waiting = [...this.kinds];
        while (waiting.length > 0) {
            const next = waiting.find(kind => !waiting.some(other => kind.comesAfter(other)));
            if (!next) {
                const ids = waiting.map(kind => kind.id).join(", ");
                throw new Error(`These kinds of tenant data wait for each other: ${ids}.`);
            }
            ordered.push(next);
            waiting = waiting.filter(kind => kind !== next);
        }
        return ordered;
    }
}
