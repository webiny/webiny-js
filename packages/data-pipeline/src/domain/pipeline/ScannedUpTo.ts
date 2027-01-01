/*
 * A scanner yields it instead of a record, after a part of its source that has none, so that a run can
 * save its place there. `cursor` is one that `scan` can continue from.
 */
export class ScannedUpTo {
    private constructor(public readonly cursor: string) {}

    public static create(cursor: string): ScannedUpTo {
        return new ScannedUpTo(cursor);
    }
}
