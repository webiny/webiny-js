import { createFeature } from "@webiny/feature/admin";
import { ListActivityRecordsGqlGateway } from "./ListActivityRecordsGqlGateway.js";
import { ListActivityRecordsRepository } from "./ListActivityRecordsRepository.js";
import { ListActivityRecordsUseCase } from "./ListActivityRecordsUseCase.js";
import { ListActivityRecordsUseCase as UseCaseAbstraction } from "./abstractions.js";

export const ListActivityRecordsFeature = createFeature({
    name: "ActivityLog/Admin/ListActivityRecords",
    register(container) {
        container.register(ListActivityRecordsUseCase);
        container.register(ListActivityRecordsRepository).inSingletonScope();
        container.register(ListActivityRecordsGqlGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
