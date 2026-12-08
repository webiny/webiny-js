import { generateAlphaNumericId } from "@webiny/utils";
import { AiPowerUpsSettingsGroup } from "./AiPowerUpsSettings/settingsGroup.js";
import { ListModelsUseCase } from "~/admin/features/listModels/abstractions.js";
import { ListModelsRepository } from "~/admin/features/listModels/abstractions.js";

class ProviderSettingsImpl implements AiPowerUpsSettingsGroup.Interface {
    name = "providers";
    label = "Providers";
    description = "Configure AI model providers.";

    constructor(
        private useCase: ListModelsUseCase.Interface,
        private repository: ListModelsRepository.Interface
    ) {}

    buildForm(form: AiPowerUpsSettingsGroup.FormBuilder): void {
        void this.useCase.execute();

        form.fields(fields => ({
            presets: fields
                .object()
                .label("Presets")
                .renderer("objectAccordionMultiple", {
                    container: false,
                    addItemLabel: "Add provider",
                    itemTitle: (data, index) => String(data.name || `Provider #${index + 1}`)
                })
                .fields(f => ({
                    id: f
                        .text()
                        .hidden()
                        .defaultValue(() => generateAlphaNumericId(10)),
                    name: f.text().label("Name").required("Name is required"),
                    model: f
                        .text()
                        .label("Model")
                        .required("Model is required")
                        .options(() => this.getModelOptions())
                        .renderer("autoComplete"),
                    apiKey: f.text().label("API Key").required("API Key is required")
                }))
                .list()
        }));

        form.layout(layout => [layout.row("presets")]);
    }

    private getModelOptions() {
        return this.repository.getModels().map(model => ({
            label: `${model.modelName} (${model.modelId})`,
            value: `${model.providerId}/${model.modelId}`
        }));
    }
}

export const ProviderSettings = AiPowerUpsSettingsGroup.createImplementation({
    implementation: ProviderSettingsImpl,
    dependencies: [ListModelsUseCase, ListModelsRepository]
});
