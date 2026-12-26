import { FieldPath } from "~/shared/FieldPath.js";
import type { EntryValues } from "./EntryValues.js";
import type { ChangesetEntry } from "./types.js";
import type { SummaryValueEntry } from "./types.js";

export interface SummaryValuesBetweenParams {
    changeset: ChangesetEntry[];
    before: EntryValues;
    after: EntryValues;
}

/**
 * The before and after values of a save's changed paths: what a summary is written from.
 *
 * The one place content values exist on a record, and only while a summary job is pending.
 *
 * Deliberately unclever: full values, no truncation. A bundle over the size ceiling gets no job at
 * all, rather than a job working from values quietly trimmed underneath it. A model given half a
 * paragraph would describe half a change and read exactly as confidently.
 */
export class SummaryValues {
    private constructor(readonly entries: SummaryValueEntry[]) {}

    static from(entries: SummaryValueEntry[] | undefined): SummaryValues {
        return new SummaryValues(entries ?? []);
    }

    static between(params: SummaryValuesBetweenParams): SummaryValues {
        const entries = params.changeset.map(change => {
            const path = FieldPath.parse(change.path);

            return {
                path: change.path,
                label: change.label,
                before: params.before.at(path),
                after: params.after.at(path)
            };
        });

        return new SummaryValues(entries);
    }

    isEmpty(): boolean {
        return this.entries.length === 0;
    }

    /**
     * A later save's values merged into a run's.
     *
     * Each path keeps the earliest `before` and takes the latest `after`, so the bundle spans from
     * where the run started to where it has got to: a reader wants to know what the run did, not
     * what its last save did.
     */
    extendedWith(addition: SummaryValues): SummaryValues {
        const byPath = new Map(this.entries.map(entry => [entry.path, entry]));

        for (const entry of addition.entries) {
            const found = byPath.get(entry.path);

            if (found) {
                byPath.set(entry.path, { ...found, after: entry.after });
                continue;
            }

            byPath.set(entry.path, entry);
        }

        return new SummaryValues([...byPath.values()]);
    }

    /**
     * Serialised size in bytes, measured before the bundle is written.
     *
     * A cyclic value can't be serialised. Nothing should produce one, but a custom field type
     * could, and counting it as infinitely large keeps it out of storage instead of failing the
     * write.
     */
    byteSize(): number {
        try {
            const serialised = JSON.stringify(this.entries) ?? "";
            return Buffer.byteLength(serialised, "utf8");
        } catch {
            return Number.POSITIVE_INFINITY;
        }
    }
}
