import { ROOT_FOLDER } from "@webiny/shared-aco";
import { ParentFolderId } from "./ParentFolderId.js";

/* A row of the catalog's folders table, without its tenant. */
export interface ICatalogFolderRow {
    id: string;
    type: string;
    slug: string;
    parent_id: string | null;
    id_path: string[];
    slug_path: string;
}

/* A folder as its entry describes it: it only knows the folder right above it. */
export interface DescribedFolder {
    id: string;
    type: string;
    slug: string;
    parentId: string | null;
}

/* A folder as the catalog has it: its place in the tree, by ids and by slugs. */
export class CatalogFolder {
    private constructor(public readonly row: ICatalogFolderRow) {}

    static from(row: ICatalogFolderRow): CatalogFolder {
        return new CatalogFolder(row);
    }

    /* The folder's place in `parent`, or at the top. */
    static place(folder: DescribedFolder, parent: CatalogFolder | null): CatalogFolder {
        const { id, type, slug } = folder;
        return new CatalogFolder({
            id,
            type,
            slug,
            parent_id: parent ? parent.id : ROOT_FOLDER,
            id_path: [...(parent?.row.id_path ?? []), id],
            slug_path: `${parent ? parent.row.slug_path : ROOT_FOLDER}/${slug}`
        });
    }

    get id(): string {
        return this.row.id;
    }

    describe(): DescribedFolder {
        const { id, type, slug, parent_id } = this.row;
        return { id, type, slug, parentId: ParentFolderId.parse(parent_id)?.value ?? null };
    }

    /* Whether the paths of everything in it stay the same, unless a folder above it changes. */
    hasSamePlace(folder: DescribedFolder): boolean {
        const { slug, parentId } = this.describe();
        return slug === folder.slug && parentId === folder.parentId;
    }

    hasSameContent(other: CatalogFolder): boolean {
        return this.toContent() === other.toContent();
    }

    private toContent(): string {
        const { id, type, slug, parent_id, id_path, slug_path } = this.row;
        return JSON.stringify([id, type, slug, parent_id, id_path, slug_path]);
    }
}
