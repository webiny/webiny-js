import { ROOT_FOLDER } from "@webiny/shared-aco";

/* The folder that an entry or another folder is in. */
export class ParentFolderId {
    private constructor(public readonly value: string) {}

    /* `null` for what isn't in any: it has no folder, or the root folder, which has no entry. */
    static parse(value: string | null | undefined): ParentFolderId | null {
        return value && value !== ROOT_FOLDER ? new ParentFolderId(value) : null;
    }
}
