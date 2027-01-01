import type { CatchUpConflictReason } from "./CatchUpConflict.js";

/* A record that a storage won't take, or won't delete, and why. */
export class RefusedRecord {
    private constructor(
        public readonly key: string,
        public readonly reason: CatchUpConflictReason,
        /* The field of the value it's refused for. */
        public readonly field: string | null,
        /*
         * Whether a later try can end well without anybody changing the record. What still needs it can
         * be gone then, and the records of a loop can have been read at different moments.
         */
        public readonly canPass: boolean
    ) {}

    /* Another record has its value of the field. */
    static taken(key: string, field: string): RefusedRecord {
        return new RefusedRecord(key, "taken", field, false);
    }

    /* As `taken`, but the round may still delete or change the record that has the value. */
    static takenForNow(key: string, field: string): RefusedRecord {
        return new RefusedRecord(key, "taken", field, true);
    }

    /* It has no value for the field. */
    static missing(key: string, field: string): RefusedRecord {
        return new RefusedRecord(key, "missing", field, false);
    }

    /* It can't be deleted: something still needs it. */
    static inUse(key: string): RefusedRecord {
        return new RefusedRecord(key, "inUse", null, true);
    }

    /* It needs a record that was deleted. */
    static needsDeleted(key: string): RefusedRecord {
        return new RefusedRecord(key, "needsDeleted", null, false);
    }

    /* It needs a record that is refused itself, and that a later try can bring. */
    static needsRefused(key: string): RefusedRecord {
        return new RefusedRecord(key, "needsRefused", null, true);
    }

    /* It would be inside itself, for example a folder in one of its own subfolders. */
    static insideItself(key: string): RefusedRecord {
        return new RefusedRecord(key, "insideItself", null, true);
    }

    isFinal(isLastPass: boolean): boolean {
        return isLastPass || !this.canPass;
    }
}
