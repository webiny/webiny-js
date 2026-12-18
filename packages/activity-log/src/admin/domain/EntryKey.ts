/** The part of an entry its key is made of. Structural, so the domain doesn't import the CMS. */
export interface KeyedEntry {
    modelId: string;
    /** The entry id, without a revision suffix: every revision shares one timeline. */
    entryId: string;
}

/**
 * Which entry a timeline belongs to. Two keys are equal when they name the same entry in the same
 * model, whatever revision the form shows.
 */
export class EntryKey {
    private constructor(private readonly value: string) {}

    static of(entry: KeyedEntry): EntryKey {
        return new EntryKey(`${entry.modelId}/${entry.entryId}`);
    }

    equals(other: EntryKey | null): boolean {
        if (!other) {
            return false;
        }

        return this.value === other.value;
    }

    toString(): string {
        return this.value;
    }
}
