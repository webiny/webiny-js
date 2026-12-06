import { createFeature } from "@webiny/feature/admin";
import { ListScheduledActionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListScheduledActionsUseCase } from "./ListScheduledActionsUseCase.js";
import { ListScheduledActionsGateway } from "./ListScheduledActionsGateway.js";

export const ListScheduledActionsFeature = createFeature({
    name: "Scheduler/ListScheduledActions",
    register(container) {
        container.register(ListScheduledActionsUseCase);
        container.register(ListScheduledActionsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
