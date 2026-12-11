import { decodeCursor } from "@webiny/utils";
import { encodeCursor } from "@webiny/utils";
import { generateAlphaNumericLowerCaseId } from "@webiny/utils";

/** Fixed width, because the key compares as a string and `10` must not sort before `9`. */
const TICK_WIDTH = 6;

/**
 * A record's sort and pagination key: its timestamp, a tick within the millisecond, and a random
 * suffix.
 *
 * The key must be unique, or a keyset cursor drops every record sharing the boundary value, and
 * monotonic, or records written inside one millisecond come back scrambled. A timestamp alone is
 * neither: it has millisecond precision and a bulk action writes many records inside one. So the
 * tick orders writes within a millisecond for this process, and the suffix keeps the key unique
 * across processes, where order inside a millisecond is undefined anyway.
 *
 * The cursors the repository hands out are opaque encodings of a sequence, so a caller holds a
 * string it cannot read and a replacement store is free to use a different format.
 */
export class RecordSequence {
    /*
     * Process-wide on purpose. The tick has to order every write this process makes inside one
     * millisecond, and a per-request clock would restart it for each request.
     */
    private static lastTimestamp = "";
    private static tick = 0;

    private constructor(readonly value: string) {}

    /** The next key for a record written at `timestamp`. */
    static next(timestamp: string): RecordSequence {
        if (timestamp === RecordSequence.lastTimestamp) {
            RecordSequence.tick++;
        } else {
            RecordSequence.lastTimestamp = timestamp;
            RecordSequence.tick = 0;
        }

        const tick = String(RecordSequence.tick).padStart(TICK_WIDTH, "0");
        const suffix = generateAlphaNumericLowerCaseId(6);

        return new RecordSequence(`${timestamp}#${tick}#${suffix}`);
    }

    static of(value: string): RecordSequence {
        return new RecordSequence(value);
    }

    /**
     * The sequence a cursor points at, or `null` for no cursor. An unreadable cursor also reads as
     * `null`, which starts the read over: costly, but a read never loses records by beginning
     * again, only by skipping ahead.
     */
    static fromCursor(cursor: string | null | undefined): RecordSequence | null {
        if (!cursor) {
            return null;
        }

        const decoded = decodeCursor(cursor);

        if (typeof decoded !== "string") {
            return null;
        }

        return new RecordSequence(decoded);
    }

    toCursor(): string {
        return encodeCursor(this.value) ?? "";
    }
}
