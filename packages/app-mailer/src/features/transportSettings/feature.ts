import { createFeature } from "@webiny/feature/admin";
import { GetTransportSettingsUseCase as GetUseCaseAbstraction } from "./abstractions.js";
import { SaveTransportSettingsUseCase as SaveUseCaseAbstraction } from "./abstractions.js";
import { TransportSettingsGateway } from "./TransportSettingsGateway.js";
import { GetTransportSettingsUseCase } from "./GetTransportSettingsUseCase.js";
import { SaveTransportSettingsUseCase } from "./SaveTransportSettingsUseCase.js";

export const TransportSettingsFeature = createFeature({
    name: "Mailer/TransportSettings",
    register(container) {
        container.register(GetTransportSettingsUseCase);
        container.register(SaveTransportSettingsUseCase);
        container.register(TransportSettingsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            getTransportSettings: container.resolve(GetUseCaseAbstraction),
            saveTransportSettings: container.resolve(SaveUseCaseAbstraction)
        };
    }
});
