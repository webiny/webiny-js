import { compareStructural } from "mobx";
import { reaction } from "mobx";
import type { IReactionDisposer } from "mobx";
import type { KeptFormState } from "~/admin/config/KeptFormState.js";
import type { PendingRow } from "~/admin/domain/listQuery/PendingRow.js";
import type { ListFormInput } from "./ListFormInput.js";
import type { ListQueryState } from "./ListQueryState.js";

/** The data key a list form reports while a condition row waits for its value. */
const UNFINISHED_KEYS = ["where"];

interface KeptRowsSnapshot {
    unfinished: string[];
    pendingRows: PendingRow[];
}

/**
 * Keeps a list form's unwritten condition rows in the editor: gives them back on mount, reports
 * them through `onKeep` once the form's loads settled, and reveals their errors on a save.
 * Stopping keeps the last report.
 */
export class KeptRowsReport {
    /** Null until the first `start`. */
    private onKeep: ((state: KeptFormState | null) => void) | null = null;
    /** The editor's save count last seen: a new one reveals the unfinished rows. */
    private saveAttempt = 0;
    /** Set by the first report: from then on every change reports, settled or not. */
    private open = false;
    private disposer: IReactionDisposer | null = null;

    public constructor(
        private readonly query: ListQueryState,
        /** The form's field and folder loads ended, with or without fields. */
        private readonly settled: () => boolean
    ) {}

    /** A kept `state` as rows; anything else is no rows. */
    public static isPendingRows(value: unknown): value is PendingRow[] {
        if (!Array.isArray(value)) {
            return false;
        }
        return value.every(item => {
            if (typeof item !== "object" || item === null || typeof item.index !== "number") {
                return false;
            }
            const row = item.row;
            if (typeof row !== "object" || row === null) {
                return false;
            }
            const texts = [row.key, row.fieldId, row.operator];
            return texts.every(text => typeof text === "string") && typeof row.filled === "boolean";
        });
    }

    /** After the stored `where` is read and the loads started. */
    public start(input: ListFormInput): void {
        this.stop();
        this.onKeep = input.onKeep;
        this.saveAttempt = input.saveAttempt;
        this.open = false;
        const kept = KeptRowsReport.isPendingRows(input.kept) ? input.kept : [];
        this.query.restore(kept, input.showUnfinished);
        this.disposer = reaction(
            () => this.snapshot(),
            snapshot => this.report(snapshot),
            { equals: compareStructural, fireImmediately: true }
        );
    }

    public follow(input: ListFormInput): void {
        this.onKeep = input.onKeep;
        if (input.saveAttempt !== this.saveAttempt) {
            this.saveAttempt = input.saveAttempt;
            this.query.revealEmpty();
        }
    }

    public stop(): void {
        this.disposer?.();
        this.disposer = null;
    }

    private snapshot(): KeptRowsSnapshot | null {
        if (!this.open && !this.settled()) {
            return null;
        }
        return { unfinished: this.query.unfinished, pendingRows: this.query.pendingRows };
    }

    private report(snapshot: KeptRowsSnapshot | null): void {
        if (!snapshot) {
            return;
        }
        this.open = true;
        if (snapshot.unfinished.length === 0 && snapshot.pendingRows.length === 0) {
            this.onKeep?.(null);
            return;
        }
        const unfinished = snapshot.unfinished.length > 0 ? [...UNFINISHED_KEYS] : [];
        this.onKeep?.({ unfinished, state: snapshot.pendingRows });
    }
}
