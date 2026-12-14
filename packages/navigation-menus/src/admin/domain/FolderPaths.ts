import type { FolderDto } from "./FolderDto.js";
import type { FolderOption } from "./FolderOption.js";

/**
 * Labels each folder with the path of titles from its top folder, "Products / Controllers", sorted
 * by label. A parent that is not in the list (deleted, or not readable) ends the path; a parent
 * cycle ends it at the first repeated folder.
 */
export class FolderPaths {
    private static readonly SEPARATOR = " / ";

    static toOptions(folders: FolderDto[]): FolderOption[] {
        const entries = folders.map((folder): [string, FolderDto] => [folder.id, folder]);
        const byId = new Map(entries);
        return folders
            .map(folder => ({ id: folder.id, label: FolderPaths.labelOf(folder, byId) }))
            .sort((a, b) => a.label.localeCompare(b.label));
    }

    private static labelOf(folder: FolderDto, byId: Map<string, FolderDto>): string {
        const titles: string[] = [];
        const seen = new Set<string>();
        let current: FolderDto | undefined = folder;
        while (current && !seen.has(current.id)) {
            seen.add(current.id);
            titles.unshift(current.title);
            current = current.parentId ? byId.get(current.parentId) : undefined;
        }
        return titles.join(FolderPaths.SEPARATOR);
    }
}
