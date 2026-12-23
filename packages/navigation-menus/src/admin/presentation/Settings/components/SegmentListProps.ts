import type { SegmentFilter } from "~/admin/presentation/Settings/SegmentFilter.js";

export interface SegmentListProps {
    canEdit: boolean;
    openKey: string | null;
    filter: SegmentFilter;
    search: string;
    onOpen(key: string): void;
    onDone(): void;
    onCancel(): void;
    onUseDefaults(): void;
    onFilter(filter: SegmentFilter): void;
    onSearch(search: string): void;
}
