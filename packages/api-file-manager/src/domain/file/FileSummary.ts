import { FolderId } from "./FolderId.js";
import type { File } from "./types.js";

export interface FileSummaryDto {
    id: string;
    name: string;
    type: string;
    size: number;
    // Ready to use, e.g. in an entry's file field or in page content.
    url: string;
    folderId: string;
    tags: string[];
    description: string;
    createdOn: string;
    savedOn: string;
}

/**
 * What the AI tools say about a file: enough to pick it and use it, without its storage key,
 * metadata or the identities that touched it.
 */
export class FileSummary {
    private constructor(private readonly dto: FileSummaryDto) {}

    static from(file: File, url: string): FileSummary {
        return new FileSummary({
            id: file.id,
            name: file.name,
            type: file.type,
            size: file.size,
            url,
            folderId: FolderId.from(file.location?.folderId).toString(),
            tags: [...(file.tags ?? [])],
            description: file.description ?? "",
            createdOn: file.createdOn,
            savedOn: file.savedOn
        });
    }

    toDto(): FileSummaryDto {
        return { ...this.dto, tags: [...this.dto.tags] };
    }
}
