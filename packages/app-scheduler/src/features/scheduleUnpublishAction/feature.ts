import { createFeature } from "@webiny/feature/admin";
import { ScheduleUnpublishActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ScheduleUnpublishActionUseCase } from "./ScheduleUnpublishActionUseCase.js";
import { ScheduleUnpublishActionGateway } from "./ScheduleUnpublishActionGateway.js";

export const ScheduleUnpublishActionFeature = createFeature({
    name: "Scheduler/ScheduleUnpublishAction",
    register(container) {
        container.register(ScheduleUnpublishActionUseCase);
        container.register(ScheduleUnpublishActionGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
