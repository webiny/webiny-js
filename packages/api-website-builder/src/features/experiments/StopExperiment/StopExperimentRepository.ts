import { Result } from "@webiny/feature/api";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry";
import { StopExperimentRepository as RepositoryAbstraction } from "./abstractions/StopExperimentRepository.js";
import { ExperimentModelProvider } from "~/domain/experiment/abstractions.js";
import type { CmsEntryWbExperimentValues } from "~/domain/experiment/abstractions.js";
import { EntryToExperimentMapper } from "~/domain/experiment/EntryToExperimentMapper.js";
import { ExperimentNotFoundError } from "~/domain/experiment/errors.js";
import { ExperimentPersistenceError } from "~/domain/experiment/errors.js";

class StopExperimentRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private updateEntry: UpdateEntryUseCase.Interface,
        private experimentModelProvider: ExperimentModelProvider.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        const experimentModel = await this.experimentModelProvider.get();
        const result = await this.updateEntry.execute<CmsEntryWbExperimentValues>(
            experimentModel,
            id,
            {
                values: {
                    status: "stopped",
                    stoppedOn: new Date().toISOString()
                }
            }
        );

        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new ExperimentNotFoundError(id));
            }
            return Result.fail(new ExperimentPersistenceError(result.error));
        }

        return Result.ok(EntryToExperimentMapper.toExperiment(result.value));
    }
}

export const StopExperimentRepository = RepositoryAbstraction.createImplementation({
    implementation: StopExperimentRepositoryImpl,
    dependencies: [UpdateEntryUseCase, ExperimentModelProvider]
});
