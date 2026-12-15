import type { SegmentFilter } from "~/admin/presentation/Settings/SegmentFilter.js";

/** What the list view of a section's segment items needs; its presence turns the list on. */
export interface SegmentListProps {
    /** Without edit permission the items have no "Use defaults" action. */
    canEdit: boolean;
    /** The key of the one open item, else null. */
    openKey: string | null;
    filter: SegmentFilter;
    search: string;
    /** Opens the item and closes the open one. */
    onOpen(key: string): void;
    /** Closes the open item and keeps its edits. */
    onDone(): void;
    /** Restores the open item's values and closes it. */
    onCancel(): void;
    /** Removes the scope's values of the open item and closes it. */
    onUseDefaults(): void;
    onFilter(filter: SegmentFilter): void;
    onSearch(search: string): void;
}
