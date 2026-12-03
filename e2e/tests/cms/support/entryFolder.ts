import type { ApiSession } from "../../../support/apiSession.ts";
import { callGraphql, requireData } from "../../../support/callGraphql.ts";
import type { TestModel } from "../../../support/contentModel.ts";

/** A folder of a model's entries. */
export interface EntryFolder {
    id: string;
    title: string;
}

interface AcoError {
    code: string | null;
    message: string | null;
}

interface ListFoldersData {
    aco: {
        listFolders: {
            data: EntryFolder[] | null;
            error: AcoError | null;
        };
    };
}

interface DeleteFolderData {
    aco: {
        deleteFolder: {
            error: AcoError | null;
        };
    };
}

const LIST_FOLDERS = /* GraphQL */ `
    query ListFolders($type: String!) {
        aco {
            listFolders(where: { type: $type }, limit: 1000) {
                data {
                    id
                    title
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const DELETE_FOLDER = /* GraphQL */ `
    mutation DeleteFolder($id: ID!) {
        aco {
            deleteFolder(id: $id) {
                error {
                    code
                    message
                }
            }
        }
    }
`;

/** Finds the model's entry folder titled `title`, or null. */
export const findEntryFolder = async (
    session: ApiSession,
    model: TestModel,
    title: string
): Promise<EntryFolder | null> => {
    const result = await callGraphql<ListFoldersData>(session, "graphql", LIST_FOLDERS, {
        type: `cms:${model.modelId}`
    });
    const listed = requireData(result, "listFolders").aco.listFolders;
    if (!listed.data) {
        throw new Error(`listFolders failed: ${listed.error?.message}`);
    }
    return listed.data.find(folder => folder.title === title) ?? null;
};

/** The error the API gives for a folder that still holds entries or folders. */
const FOLDER_NOT_EMPTY = "Folder is not empty.";

/** How long a delete is retried while the API still reports the folder as not empty. */
const NOT_EMPTY_TIMEOUT_MS = 15_000;
const NOT_EMPTY_INTERVAL_MS = 1_000;

/**
 * Deletes the folder. Empty it first. Returns the error message, or null when it is gone.
 *
 * The API checks that a folder is empty by listing its entries. With OpenSearch that list comes
 * from the search index, which still shows an entry for a moment after it is deleted. So a delete
 * right after the folder was emptied can be refused as not empty, and it is tried again for up to
 * `NOT_EMPTY_TIMEOUT_MS`.
 */
export const deleteEntryFolder = async (
    session: ApiSession,
    folder: EntryFolder
): Promise<string | null> => {
    const deadline = Date.now() + NOT_EMPTY_TIMEOUT_MS;
    for (;;) {
        const result = await callGraphql<DeleteFolderData>(session, "graphql", DELETE_FOLDER, {
            id: folder.id
        });
        const error =
            result.errors?.[0]?.message ?? result.data?.aco.deleteFolder.error?.message ?? null;
        if (error !== FOLDER_NOT_EMPTY || Date.now() >= deadline) {
            return error;
        }
        await new Promise(resolve => setTimeout(resolve, NOT_EMPTY_INTERVAL_MS));
    }
};
