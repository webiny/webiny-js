export interface NavigationCmsEntry {
    modelId: string;
    id: string;
    entryId: string;
    createdOn: string;
    firstPublishedOn?: string;
    lastPublishedOn?: string;
    values: Record<string, unknown>;
}
