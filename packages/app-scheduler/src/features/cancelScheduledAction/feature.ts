import { createFeature } from "@webiny/feature/admin";
import { CancelScheduledActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CancelScheduledActionUseCase } from "./CancelScheduledActionUseCase.js";
import { CancelScheduledActionGateway } from "./CancelScheduledActionGateway.js";

export const CancelScheduledActionFeature = createFeature({
    name: "Scheduler/CancelScheduledAction",
    register(container) {
        container.register(CancelScheduledActionUseCase);
        container.register(CancelScheduledActionGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
