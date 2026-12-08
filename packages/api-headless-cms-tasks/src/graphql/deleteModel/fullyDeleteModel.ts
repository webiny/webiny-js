import type { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";
import type { IDeleteCmsModelTask } from "~/features/DeleteModelTask/types.js";
import type { IDeleteModelTaskInput } from "~/features/DeleteModelTask/types.js";
import { createDeleteModelStore } from "~/helpers/store.js";
import { createStoreValue } from "~/helpers/store.js";
import { DELETE_MODEL_TASK } from "~/constants.js";
import { getStatus } from "~/graphql/deleteModel/status.js";
import { assertModelDeletable } from "~/graphql/deleteModel/assertModelDeletable.js";
import { NotAuthorizedError } from "@webiny/api-headless-cms/utils/errors.js";
import type { AccessControl } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import type { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/abstractions.js";
import type { TriggerTaskUseCase } from "@webiny/background-tasks/api";

export interface IFullyDeleteModelParams {
    readonly getModel: GetModelUseCase.Interface;
    readonly accessControl: AccessControl.Interface;
    readonly keyValueStore: GlobalKeyValueStore.Interface;
    readonly triggerTask: TriggerTaskUseCase.Interface;
    readonly identityContext: IdentityContext.Interface;
    readonly modelId: string;
}

export const fullyDeleteModel = async (
    params: IFullyDeleteModelParams
): Promise<IDeleteCmsModelTask> => {
    const { getModel, accessControl, keyValueStore, triggerTask, identityContext, modelId } =
        params;

    const modelResult = await getModel.execute(modelId);
    if (modelResult.isFail()) {
        throw modelResult.error;
    }
    const model = modelResult.value;

    if (model.isPrivate) {
        throw new Error(`Cannot delete private model.`);
    }

    await assertModelDeletable({ accessControl, model });

    /**
     * Security: the task deletes every entry of the model, so the caller must be able to
     * delete entries and must not be limited to its own entries.
     */
    const canDeleteEntries = await accessControl.canAccessEntry({ model, rwd: "d" });
    const onlyOwnedEntries = await accessControl.canAccessOnlyOwnedEntries({ model });
    if (!canDeleteEntries || onlyOwnedEntries) {
        throw new NotAuthorizedError(`Not allowed to delete "${model.modelId}" entries.`);
    }

    const store = createDeleteModelStore(keyValueStore, model.tenant);
    const existing = await store.get(model.modelId);
    if (existing?.task) {
        throw new Error(
            `Model "${modelId}" is already getting deleted. Task id: ${existing.task}.`
        );
    }

    const triggerResult = await triggerTask.execute<IDeleteModelTaskInput>({
        input: {
            modelId
        },
        definition: DELETE_MODEL_TASK,
        name: `Fully delete model: ${modelId}`
    });

    const task = triggerResult.value;

    const identity = identityContext.getIdentity();

    await store.set(
        createStoreValue({
            ...model,
            identity: {
                id: identity.id,
                type: identity.type,
                displayName: identity.displayName
            },
            task: task.id
        })
    );

    return {
        id: task.id,
        status: getStatus(task.taskStatus),
        total: 0,
        deleted: 0
    };
};
