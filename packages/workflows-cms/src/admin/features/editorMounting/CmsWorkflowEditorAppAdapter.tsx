import React from "react";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { ListModelsUseCase } from "@webiny/app-headless-cms/features/model/listModels/abstractions.js";
import { CmsReviewContentAdapter } from "~/admin/features/gateway/CmsReviewContentAdapter/abstractions.js";
import { ModelIcon } from "~/admin/utils/ModelIcon.js";
import { CmsFolderType } from "~/shared/CmsFolderType.js";
import { CmsWorkflowEditorAppAdapter as AdapterAbstraction } from "./abstractions.js";

class CmsWorkflowEditorAppAdapterImpl implements AdapterAbstraction.Interface {
    public readonly appKind = "cms";
    public readonly panelLabel = "Content models";
    public readonly appliesToLabel = "CMS";

    constructor(
        private listModels: ListModelsUseCase.Interface,
        private modelsCache: ModelsCache.Interface,
        public readonly contentAdapter: CmsReviewContentAdapter.Interface
    ) {}

    async init(): Promise<void> {
        await this.listModels.execute();
    }

    renderModelIcon(modelId: string): React.ReactNode {
        const model = this.modelsCache.getItem(item => item.modelId === modelId);
        if (!model) {
            return null;
        }

        return <ModelIcon model={model} fallbackLabel={modelId} />;
    }

    getFolderType(modelId: string | null): string {
        return CmsFolderType.forModel(modelId ?? "").toString();
    }
}

export const CmsWorkflowEditorAppAdapter = AdapterAbstraction.createImplementation({
    implementation: CmsWorkflowEditorAppAdapterImpl,
    dependencies: [ListModelsUseCase, ModelsCache, CmsReviewContentAdapter]
});
