import { TaskService } from "@webiny/background-tasks/api/domain/TaskService.js";
import { NotOnCloudflareYetError } from "./NotOnCloudflareYetError.js";

class UnavailableTaskServiceImpl implements TaskService.Interface {
    async send(): Promise<unknown | null> {
        throw new NotOnCloudflareYetError("Background tasks are");
    }

    async fetch(): Promise<unknown | null> {
        return null;
    }
}

export const UnavailableTaskService = TaskService.createImplementation({
    implementation: UnavailableTaskServiceImpl,
    dependencies: []
});
