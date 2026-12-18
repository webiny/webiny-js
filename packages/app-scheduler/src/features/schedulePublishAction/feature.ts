import { createFeature } from "@webiny/feature/admin";
import { SchedulePublishActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { SchedulePublishActionUseCase } from "./SchedulePublishActionUseCase.js";
import { SchedulePublishActionGateway } from "./SchedulePublishActionGateway.js";

export const SchedulePublishActionFeature = createFeature({
    name: "Scheduler/SchedulePublishAction",
    register(container) {
        container.register(SchedulePublishActionUseCase);
        container.register(SchedulePublishActionGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
