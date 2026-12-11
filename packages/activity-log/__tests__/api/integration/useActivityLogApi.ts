import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { Extension } from "~/api/Extension.js";
import { useTestRequest } from "../support/useTestRequest.js";
import { ArticleTestModel } from "./ArticleTestModel.js";
import { RecordingTaskService } from "./RecordingTaskService.js";

export interface UseActivityLogApiParams {
    identity?: IdentityData;
    permissions?: { name: string; [key: string]: unknown }[];
    /** Whether the licence grants the activity log. On unless a test turns it off. */
    licensed?: boolean;
}

/**
 * The activity log as a project runs it: the real extension behind its licence gate, on a real CMS,
 * with `/graphql` served. Requests made with different identities share one store.
 */
export const useActivityLogApi = (params: UseActivityLogApiParams = {}) => {
    const tasks = new RecordingTaskService();
    const licensed = params.licensed ?? true;

    return useTestRequest({
        identity: params.identity,
        permissions: params.permissions,
        licence: createTestWcpLicense({ collaboration: licensed, activityLog: licensed }),
        setup: container => {
            container.register(ArticleTestModel);
            container.registerInstance(TaskService, tasks);

            Extension.register(container);
        }
    });
};
