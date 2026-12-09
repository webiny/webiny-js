/** A folder as `aco.listFolders` returns it: only the fields the folder options need. */
export interface FolderDto {
    id: string;
    title: string;
    parentId: string | null;
}
