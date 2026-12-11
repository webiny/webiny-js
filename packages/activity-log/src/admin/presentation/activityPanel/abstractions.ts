import { createAbstraction } from "@webiny/feature/admin";
import type { ActionBadge } from "~/admin/domain/ActionDescription.js";
import type { ActorKind } from "~/admin/domain/ActorDescription.js";
import type { MachineIcon } from "~/admin/domain/ActorDescription.js";
import type { PermissionedModel } from "~/admin/domain/HiddenFields.js";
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
    /**
     * The model's fields and layout, with their access rules. The fields they hide from this
     * reader are left out of the timeline as though they never changed, the way the form beside
     * it leaves them out.
     */
    model: PermissionedModel;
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
    /** The save's clock time to the second, shown when a run holds several saves. */
    clock: string;
    truncated: boolean;
    groups: IActivityFieldGroupVm[];
}

export interface IActivityRunVm {
    id: string;
    /** The clock time of the run's first save, which heads the run in the ledger. */
    clock: string;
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
    /** Whether `timestamp` parses, so it can be shown as a relative time. */
    timeIsValid: boolean;
    /** The exact time on hover: a span from the first save when the row covers several. */
    exactTime: string;
    occurrences: number;
    subjectLabel: string | null;
    hasNote: boolean;
    changedFieldCount: number;
    fieldsLine: string;
    truncated: boolean;
    /** Whether the row opens: only a row that changed fields has anything to disclose. */
    expandable: boolean;
    summary: IActivitySentenceVm | null;
    summaryPending: boolean;
    /** What the row shows once opened. Built the first time it is read, so read it only then. */
    readonly runs: IActivityRunVm[];
    /** Always false: a changeset records which fields changed, never what they became. */
    readonly valuesAvailable: false;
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

/** One choice in a filter menu. */
export interface IActivityFilterChoiceVm {
    /** What the presenter's filter command takes. */
    value: string;
    label: string;
    selected: boolean;
    /** "3 rows". */
    rowsLabel: string;
    /** A revision's publishing status, where the form knows it. */
    status: string | null;
    /** An actor's kind, for its icon. Null on a revision. */
    actorKind: "person" | "machine" | null;
}

/** One filter menu: the control naming the current value, and what else the history offers. */
export interface IActivityFilterMenuVm {
    /** False when there is nothing to filter by, as for actors when every one is withheld. */
    offered: boolean;
    /** The selected choice's label, or `allLabel`. */
    label: string;
    allLabel: string;
    /** Whether this filter narrows the timeline. */
    set: boolean;
    clearLabel: string;
    /** Said once at the foot of the menu: what the choices are drawn from. */
    note: string;
    choices: IActivityFilterChoiceVm[];
}

export interface IActivityPanelViewModel {
    /**
     * Whether there is an entry to show the activity of. A new entry has none until it is saved,
     * so the panel and its toggle stay away.
     */
    available: boolean;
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
    /** What the panel says about `recordedFrom`, in the reader's locale. */
    coverageNotice: string | null;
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
    filterMenus: {
        revision: IActivityFilterMenuVm;
        actor: IActivityFilterMenuVm;
    };
    groups: IActivityRevisionGroupVm[];
}

export interface IActivityPanelPresenter {
    readonly vm: IActivityPanelViewModel;
    /**
     * Tells the panel which entry the form shows, on every change. A different entry starts over;
     * a new save of the same entry refreshes the timeline in place.
     */
    setEntry(entry: IActivityPanelEntry): void;
    /**
     * Follows an entry the form shows, calling `setEntry` whenever what `source` reads changes.
     * `source` returns `null` while there is no saved entry, which forgets the timeline. Stopped by
     * `dispose()`, or by following another source.
     */
    follow(source: () => IActivityPanelEntry | null): void;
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
    export type Run = IActivityRunVm;
    export type Save = IActivitySaveVm;
    export type FieldGroup = IActivityFieldGroupVm;
    export type Field = IActivityFieldVm;
    export type Sentence = IActivitySentenceVm;
    export type Actor = IActivityActorVm;
    export type ActorOption = IActivityActorOptionVm;
    export type RevisionOption = IActivityRevisionOptionVm;
    export type FilterMenu = IActivityFilterMenuVm;
    export type FilterChoice = IActivityFilterChoiceVm;
}
