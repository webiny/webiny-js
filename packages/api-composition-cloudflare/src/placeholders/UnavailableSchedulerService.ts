import { SchedulerService } from "@webiny/api-scheduler/shared/abstractions.js";
import { NotOnCloudflareYetError } from "./NotOnCloudflareYetError.js";

// Publishing and deleting also cancel a schedule, so asking for one and removing it must work.
class UnavailableSchedulerServiceImpl implements SchedulerService.Interface {
    async create(): Promise<void> {
        throw new NotOnCloudflareYetError("Scheduled publishing is");
    }

    async update(): Promise<void> {
        throw new NotOnCloudflareYetError("Scheduled publishing is");
    }

    async retryLater(): Promise<void> {
        throw new NotOnCloudflareYetError("Scheduled publishing is");
    }

    async delete(): Promise<void> {}

    async exists(): Promise<boolean> {
        return false;
    }
}

export const UnavailableSchedulerService = SchedulerService.createImplementation({
    implementation: UnavailableSchedulerServiceImpl,
    dependencies: []
});
