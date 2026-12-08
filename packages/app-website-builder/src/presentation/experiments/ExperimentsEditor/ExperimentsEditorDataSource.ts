import { GetExperimentPausedUseCase } from "~/features/experiments/index.js";
import { ListExperimentsUseCase } from "~/features/experiments/index.js";
import { ListVariantsUseCase } from "~/features/experiments/index.js";
import type { ExperimentDto } from "~/features/experiments/index.js";
import type { VariantDto } from "~/features/experiments/index.js";
import { ExperimentsEditorDataSource as Abstraction } from "./abstractions/ExperimentsEditorDataSource.js";
import { type IExperimentsEditorDataSource } from "./abstractions/ExperimentsEditorDataSource.js";

/**
 * Loads a page's experiments, a single experiment's variants, and the runtime kill-switch state for
 * the editor-embedded experiments UI. A failed load falls back to an empty list (or "not paused").
 */
class ExperimentsEditorDataSourceImpl implements IExperimentsEditorDataSource {
    constructor(
        private readonly listExperimentsUseCase: ListExperimentsUseCase.Interface,
        private readonly listVariantsUseCase: ListVariantsUseCase.Interface,
        private readonly getExperimentPausedUseCase: GetExperimentPausedUseCase.Interface
    ) {}

    async listExperiments(pageEntryId: string): Promise<ExperimentDto[]> {
        const result = await this.listExperimentsUseCase.execute(pageEntryId);
        return result.isOk() ? result.value : [];
    }

    async listVariants(experimentId: string): Promise<VariantDto[]> {
        const result = await this.listVariantsUseCase.execute(experimentId);
        return result.isOk() ? result.value : [];
    }

    async getExperimentPaused(experimentEntryId: string): Promise<boolean> {
        const result = await this.getExperimentPausedUseCase.execute(experimentEntryId);
        return result.isOk() ? result.value : false;
    }
}

export const ExperimentsEditorDataSource = Abstraction.createImplementation({
    implementation: ExperimentsEditorDataSourceImpl,
    dependencies: [ListExperimentsUseCase, ListVariantsUseCase, GetExperimentPausedUseCase]
});
