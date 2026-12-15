import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { SegmentFilter } from "~/admin/presentation/Settings/SegmentFilter.js";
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

    /** A key of the open item differs from its snapshot; false with no open item or draft. */
    isChanged(draft: SettingsDraft | null, scopeId: string): boolean {
        if (!draft || this.openKey === null) {
            return false;
        }
        const current = draft.values(scopeId);
        return this.snapshots.some(snapshot => SegmentItemsState.differs(snapshot, current));
    }

    /** Closes the item and restores its keys; returns the keys whose value changed. */
    cancel(draft: SettingsDraft | null, scopeId: string): string[] {
        if (!draft) {
            this.done();
            return [];
        }
        const current = draft.values(scopeId);
        const changed: string[] = [];
        for (const snapshot of this.snapshots) {
            if (SegmentItemsState.differs(snapshot, current)) {
                changed.push(snapshot.key);
            }
            if (snapshot.owned) {
                draft.set(scopeId, snapshot.key, snapshot.value);
            } else {
                draft.remove(scopeId, snapshot.key);
            }
        }
        this.done();
        return changed;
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

    /** The key's ownership or value is not the one it had when the item opened. */
    private static differs(
        snapshot: SegmentKeySnapshot,
        current: Record<string, unknown>
    ): boolean {
        const owned = Object.hasOwn(current, snapshot.key);
        return owned !== snapshot.owned || !Object.is(current[snapshot.key], snapshot.value);
    }
}
