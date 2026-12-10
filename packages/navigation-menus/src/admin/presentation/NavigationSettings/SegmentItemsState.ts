import { makeAutoObservable, observableRef } from "mobx";
import type { SegmentFilter } from "../Settings/SegmentFilter.js";
import type { SettingsDraft } from "./SettingsDraft.js";
import type { SegmentKeySnapshot } from "./SegmentKeySnapshot.js";

/**
 * Which segment item is open, the list's filter and search, and the snapshot of the open item's
 * keys that Cancel restores. One item is open at a time; closing keeps its edits.
 */
export class SegmentItemsState {
    openKey: string | null = null;
    filter: SegmentFilter = "all";
    search = "";
    private snapshots: SegmentKeySnapshot[] = [];

    private constructor() {
        makeAutoObservable<SegmentItemsState, "snapshots">(this, { snapshots: observableRef });
    }

    static create(): SegmentItemsState {
        return new SegmentItemsState();
    }

    /** Opens the item, closing the open one; its own key again is Done. */
    open(key: string, keys: string[], values: Record<string, unknown>): void {
        if (this.openKey === key) {
            this.done();
            return;
        }
        this.openKey = key;
        this.snapshots = keys.map(settingKey => ({
            key: settingKey,
            owned: Object.hasOwn(values, settingKey),
            value: values[settingKey]
        }));
    }

    done(): void {
        this.openKey = null;
        this.snapshots = [];
    }

    /** Restores the open item's keys and closes it; returns the restored keys. */
    cancel(draft: SettingsDraft | null, scopeId: string): string[] {
        if (!draft) {
            return [];
        }
        const restored = this.snapshots.map(snapshot => snapshot.key);
        for (const snapshot of this.snapshots) {
            if (snapshot.owned) {
                draft.set(scopeId, snapshot.key, snapshot.value);
            } else {
                draft.remove(scopeId, snapshot.key);
            }
        }
        this.done();
        return restored;
    }

    /** Removes this scope's values of the keys and closes the item; false without a draft. */
    useDefaults(draft: SettingsDraft | null, scopeId: string, keys: string[]): boolean {
        if (!draft) {
            return false;
        }
        for (const key of keys) {
            draft.remove(scopeId, key);
        }
        this.done();
        return true;
    }

    reset(): void {
        this.done();
    }

    setFilter(filter: SegmentFilter): void {
        this.filter = filter;
    }

    setSearch(search: string): void {
        this.search = search;
    }
}
