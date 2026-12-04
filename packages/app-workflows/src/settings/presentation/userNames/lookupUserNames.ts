import type { WorkflowUserList } from "~/editor/domain/types.js";
import { chunkIds } from "~/editor/presentation/editor/chunkIds.js";
import { USER_IDS_LIMIT } from "~/editor/presentation/editor/constants.js";
import type { ListWorkflowUsersUseCase } from "~/config/useCases/listWorkflowUsers/abstractions.js";

/*
 * Asks `listUsers({ ids })` for the ids in chunks of 200, concurrently, and settles every chunk: a
 * failed chunk leaves its ids unknown to the caller (R321).
 */
export const lookupUserNames = (
    listWorkflowUsers: ListWorkflowUsersUseCase.Interface,
    ids: string[]
): Promise<PromiseSettledResult<WorkflowUserList>[]> => {
    const chunks = chunkIds(ids, USER_IDS_LIMIT);
    const calls = chunks.map(chunk => {
        // A synchronous throw of the call becomes a rejection, which allSettled catches.
        return Promise.resolve().then(() => {
            return listWorkflowUsers.execute({
                search: null,
                ids: chunk,
                teamIds: null,
                limit: null
            });
        });
    });
    return Promise.allSettled(calls);
};
