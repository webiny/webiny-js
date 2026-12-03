import type { ApiSession } from "../../../support/apiSession.ts";
import { callGraphql } from "../../../support/callGraphql.ts";
import { requireData } from "../../../support/callGraphql.ts";
import { retryWhile } from "../../../support/retryWhile.ts";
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

interface ListFolderEntriesData {
    entries: {
        data: { id: string }[] | null;
        error: AcoError | null;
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

/**
 * Whether the API lists any of the model's entries in the folder. This is the same list the API
 * reads to decide whether a folder is empty, so with OpenSearch it shows a move or a delete with a
 * delay, as the folder delete does.
 */
export const folderHasEntries = async (
    session: ApiSession,
    model: TestModel,
    folder: EntryFolder
): Promise<boolean> => {
    const query = /* GraphQL */ `
        query ListFolderEntries($where: ${model.singularApiName}ListWhereInput) {
            entries: list${model.pluralApiName}(where: $where, limit: 1) {
                data {
                    id
                }
                error {
                    code
                    message
                }
            }
        }
    `;
    const result = await callGraphql<ListFolderEntriesData>(session, "cms/manage", query, {
        where: { wbyAco_location: { folderId: folder.id } }
    });
    const listed = requireData(result, `list${model.pluralApiName}`).entries;
    if (!listed.data) {
        throw new Error(`list${model.pluralApiName} failed: ${listed.error?.message}`);
    }
    return listed.data.length > 0;
};

/** The code of the error the API gives for a folder that still holds entries or folders. */
const FOLDER_NOT_EMPTY_CODE = "Aco/Folder/NotEmpty";

/**
 * Deletes the folder. Empty it first. Returns the error message, or null when it is gone.
 *
 * The API checks that a folder is empty by listing its entries. With OpenSearch that list comes
 * from the search index, which still shows an entry for a moment after it is deleted. So a delete
 * right after the folder was emptied can be refused as not empty, and it is tried again for a while.
 */
export const deleteEntryFolder = async (
    session: ApiSession,
    folder: EntryFolder
): Promise<string | null> => {
    const deleteFolder = async (): Promise<AcoError | null> => {
        const result = await callGraphql<DeleteFolderData>(session, "graphql", DELETE_FOLDER, {
            id: folder.id
        });
        const graphqlError = result.errors?.[0];
        if (graphqlError) {
            return { code: null, message: graphqlError.message };
        }
        return result.data?.aco.deleteFolder.error ?? null;
    };
    const isIndexBehind = (error: AcoError | null) => {
        return error?.code === FOLDER_NOT_EMPTY_CODE;
    };
    const error = await retryWhile(deleteFolder, isIndexBehind);
    if (!error) {
        return null;
    }
    return error.message ?? error.code ?? "deleteFolder failed";
};
