import { createAbstraction } from "@webiny/feature/admin";
import type { ActionBadge } from "~/admin/domain/ActionDescription.js";
import type { ActorKind } from "~/admin/domain/ActorDescription.js";
import type { MachineIcon } from "~/admin/domain/ActorDescription.js";
import type { SentenceKind } from "~/admin/domain/TimelineSentence.js";
import type { SentenceSegment } from "~/admin/domain/TimelineSentence.js";
import type { TimelineStatus } from "~/admin/domain/TimelineState.js";
import type { WrittenTarget } from "~/admin/domain/WriteSignature.js";

/** The entry the panel is about, as the entry form knows it. */
export interface IActivityPanelEntry {
    /** The entry id, without a revision suffix. */
    entryId: string;
    modelId: string;
    /** The revision the form shows, so its group is marked current and opens first. */
    revision: string;
    /** That revision's publishing status, known before the revision list arrives. */
    status: string | null;
    /** Publishing status per revision id, from the form's own revision list. */
    revisionStatuses: Record<string, string>;
    /** Fields this reader has no access to, withheld from the timeline the way the form does. */
    hiddenFieldIds: string[];
    /** The entry as last saved. A change to it means a save, which refreshes the timeline. */
    written: WrittenTarget;
}

export interface IActivityActorVm {
    kind: ActorKind;
    name: string;
    initials: string;
    machineIcon: MachineIcon | null;
    badge: string | null;
    via: string | null;
    color: string | null;
}

export interface IActivitySentenceVm {
    text: string;
    kind: SentenceKind;
    segments: SentenceSegment[];
    /** Only a model's prose is marked. */
    generated: boolean;
}

export interface IActivityFieldVm {
    label: string;
    /** Containing fields and label: `Sections › Blocks › Title`. */
    text: string;
    position: number | null;
    operation: string | null;
}

export interface IActivityFieldGroupVm {
    key: string;
    /** Containing fields, middle elided past two levels. Empty at the root. */
    pathLabel: string;
    fullPath: string;
    /** "4 levels", only where `pathLabel` elides something. */
    depth: string;
    fields: IActivityFieldVm[];
}

export interface IActivitySaveVm {
    id: string;
    timestamp: string;
    truncated: boolean;
    groups: IActivityFieldGroupVm[];
}

export interface IActivityRunVm {
    id: string;
    sentence: IActivitySentenceVm | null;
    pending: boolean;
    showSaveTimes: boolean;
    grouped: boolean;
    saves: IActivitySaveVm[];
}

/** One row: a record, or a run of saves collapsed into one. */
export interface IActivityRowVm {
    /** The newest record's id, which is also the list key. */
    id: string;
    action: string;
    /** Completes "<who> …": "edited 3 fields". */
    sentence: string;
    badge: ActionBadge | null;
    actor: IActivityActorVm;
    source: string;
    timestamp: string;
    earliestTimestamp: string;
    spansTime: boolean;
    occurrences: number;
    subjectLabel: string | null;
    hasNote: boolean;
    changedFieldCount: number;
    hiddenFieldCount: number;
    fieldsLine: string;
    truncated: boolean;
    summary: IActivitySentenceVm | null;
    summaryPending: boolean;
    /** What the row shows once opened. */
    runs: IActivityRunVm[];
    /** Always false: a changeset records which fields changed, never what they became. */
    valuesAvailable: false;
}

export interface IActivityRevisionGroupVm {
    revision: string;
    /** "Revision 4". */
    label: string;
    /** "9 saves · 1–2 Sep". */
    meta: string;
    /** "Nina Kovač and Marko Ilić". */
    who: string;
    isCurrent: boolean;
    status: string | null;
    open: boolean;
    rows: IActivityRowVm[];
}

export interface IActivityActorOptionVm {
    id: string;
    displayName: string;
    isMachine: boolean;
    rows: number;
}

export interface IActivityRevisionOptionVm {
    revision: string;
    label: string;
    status: string | null;
    rows: number;
}

export interface IActivityPanelViewModel {
    /** Whether the panel is showing. Shared by the header toggle and the panel. */
    open: boolean;
    /**
     * True from the first time the panel opens for this entry. The panel fetches on its first
     * open, never before, and stays mounted afterwards so it can animate closed.
     */
    mounted: boolean;
    loading: boolean;
    loadingMore: boolean;
    /** A refresh after a save is in flight, with the previous rows still on screen. */
    refreshing: boolean;
    /** Why the timeline couldn't load. Never set by a background refresh or poll. */
    error: string | null;
    hasMore: boolean;
    status: TimelineStatus;
    /** "31 saves across 4 revisions loaded · older activity available". */
    headline: string;
    /** Set when the timeline doesn't cover the entry's whole life: history before it is unknown. */
    recordedFrom: string | null;
    /** What to tell a reader whose filters matched nothing. */
    emptyFilteredHint: string;
    filterBar: {
        open: boolean;
        /** How many filters are applied, for the count on the filter button. */
        count: number;
    };
    filters: {
        revision: string | null;
        actorId: string | null;
    };
    filtersActive: boolean;
    actorOptions: IActivityActorOptionVm[];
    revisionOptions: IActivityRevisionOptionVm[];
    groups: IActivityRevisionGroupVm[];
}

export interface IActivityPanelPresenter {
    readonly vm: IActivityPanelViewModel;
    /**
     * Tells the panel which entry the form shows, on every change. A different entry starts over;
     * a new save of the same entry refreshes the timeline in place.
     */
    setEntry(entry: IActivityPanelEntry): void;
    show(): void;
    hide(): void;
    toggle(): void;
    toggleFilterBar(): void;
    setRevisionFilter(revision: string | null): void;
    setActorFilter(actorId: string | null): void;
    /** Opens or closes a revision's group. */
    toggleRevision(revision: string): void;
    loadMore(): Promise<void>;
    /** Loads the timeline again from its newest page, on the reader's request. */
    reload(): Promise<void>;
    /** Forgets the entry and resets everything: the presenter outlives the form. */
    dispose(): void;
}

export const ActivityPanelPresenter = createAbstraction<IActivityPanelPresenter>(
    "ActivityLog/Admin/ActivityPanelPresenter"
);

export namespace ActivityPanelPresenter {
    export type Interface = IActivityPanelPresenter;
    export type ViewModel = IActivityPanelViewModel;
    export type Entry = IActivityPanelEntry;
    export type Row = IActivityRowVm;
    export type RevisionGroup = IActivityRevisionGroupVm;
}
