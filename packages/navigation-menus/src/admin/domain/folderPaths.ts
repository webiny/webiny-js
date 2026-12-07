import type { FolderDto } from "./FolderDto.js";
import type { FolderOption } from "./FolderOption.js";

const SEPARATOR = " / ";

/**
 * Labels each folder with the path of titles from its top folder, "Products / Controllers", sorted
 * by label. A parent that is not in the list (deleted, or not readable) ends the path; a parent
 * cycle ends it at the first repeated folder.
 */
export const folderPaths = (folders: FolderDto[]): FolderOption[] => {
    const byId = new Map(folders.map(folder => [folder.id, folder]));

    const labelOf = (folder: FolderDto): string => {
        const titles: string[] = [];
        const seen = new Set<string>();
        let current: FolderDto | undefined = folder;
        while (current && !seen.has(current.id)) {
            seen.add(current.id);
            titles.unshift(current.title);
            current = current.parentId ? byId.get(current.parentId) : undefined;
        }
        return titles.join(SEPARATOR);
    };

    return folders
        .map(folder => ({ id: folder.id, label: labelOf(folder) }))
        .sort((a, b) => a.label.localeCompare(b.label));
};
