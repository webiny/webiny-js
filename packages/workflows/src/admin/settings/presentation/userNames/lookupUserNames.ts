import { chunkIds } from "~/admin/editor/presentation/editor/chunkIds.js";
import { USER_IDS_LIMIT } from "~/admin/editor/presentation/editor/constants.js";
import type { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";

export type UserNamesAnswer = Awaited<ListWorkflowUsersUseCase.Return>;

/*
 * Asks `listUsers({ ids })` for the ids in chunks of 200, concurrently, and answers every chunk's
 * `Result`: a failed chunk leaves its ids unknown to the caller (R321).
 */
export const lookupUserNames = (
    listWorkflowUsers: ListWorkflowUsersUseCase.Interface,
    ids: string[]
): Promise<UserNamesAnswer[]> => {
    const chunks = chunkIds(ids, USER_IDS_LIMIT);
    const calls = chunks.map(chunk => {
        return listWorkflowUsers.execute({
            search: null,
            ids: chunk,
            teamIds: null,
            limit: null
        });
    });
    return Promise.all(calls);
};
