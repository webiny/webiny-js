import { createFeature } from "@webiny/feature/admin";
import { ExperimentsGateway as GatewayAbstraction } from "./abstractions.js";
import { ExperimentsGateway } from "./ExperimentsGateway.js";
import { ListExperimentsUseCase } from "./listExperiments/ListExperimentsUseCase.js";
import { GetExperimentPausedUseCase } from "./getExperimentPaused/GetExperimentPausedUseCase.js";
import { PauseExperimentUseCase } from "./pauseExperiment/PauseExperimentUseCase.js";
import { ResumeExperimentUseCase } from "./resumeExperiment/ResumeExperimentUseCase.js";
import { StartExperimentUseCase } from "./startExperiment/StartExperimentUseCase.js";
import { StopExperimentUseCase } from "./stopExperiment/StopExperimentUseCase.js";
import { CreateExperimentUseCase } from "./createExperiment/CreateExperimentUseCase.js";
import { UpdateExperimentUseCase } from "./updateExperiment/UpdateExperimentUseCase.js";
import { DeleteExperimentUseCase } from "./deleteExperiment/DeleteExperimentUseCase.js";
import { ListVariantsUseCase } from "./listVariants/ListVariantsUseCase.js";
import { GetVariantUseCase } from "./getVariant/GetVariantUseCase.js";
import { CreateVariantUseCase } from "./createVariant/CreateVariantUseCase.js";
import { UpdateVariantUseCase } from "./updateVariant/UpdateVariantUseCase.js";
import { DeleteVariantUseCase } from "./deleteVariant/DeleteVariantUseCase.js";

/**
 * The experiments gateway and one use case per experiment and variant action.
 */
export const ExperimentsFeature = createFeature({
    name: "WebsiteBuilder/Experiments",
    register(container) {
        container.register(ExperimentsGateway).inSingletonScope();
        container.register(ListExperimentsUseCase);
        container.register(GetExperimentPausedUseCase);
        container.register(PauseExperimentUseCase);
        container.register(ResumeExperimentUseCase);
        container.register(StartExperimentUseCase);
        container.register(StopExperimentUseCase);
        container.register(CreateExperimentUseCase);
        container.register(UpdateExperimentUseCase);
        container.register(DeleteExperimentUseCase);
        container.register(ListVariantsUseCase);
        container.register(GetVariantUseCase);
        container.register(CreateVariantUseCase);
        container.register(UpdateVariantUseCase);
        container.register(DeleteVariantUseCase);
    },
    resolve(container) {
        return {
            gateway: container.resolve(GatewayAbstraction)
        };
    }
});
