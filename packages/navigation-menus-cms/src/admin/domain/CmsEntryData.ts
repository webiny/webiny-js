/** What a `cmsEntry` node stores in `data`; `entryId` is absent until an entry is picked. */
export interface CmsEntryData {
    modelId: string;
    entryId?: string;
}
