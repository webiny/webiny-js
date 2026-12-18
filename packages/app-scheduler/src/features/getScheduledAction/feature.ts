import { createFeature } from "@webiny/feature/admin";
import { GetScheduledActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetScheduledActionUseCase } from "./GetScheduledActionUseCase.js";
import { GetScheduledActionGateway } from "./GetScheduledActionGateway.js";

export const GetScheduledActionFeature = createFeature({
    name: "Scheduler/GetScheduledAction",
    register(container) {
        container.register(GetScheduledActionUseCase);
        container.register(GetScheduledActionGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
