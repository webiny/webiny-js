import React from "react";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { Routes } from "@webiny/app-headless-cms/routes.js";
import type { ReviewContentRef } from "@webiny/workflows/admin/review/content/IReviewContentAdapter.js";
import { renderModelIconOrFallback } from "~/admin/utils/renderModelIconOrFallback.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CmsReviewContentAdapter as AdapterAbstraction } from "./abstractions.js";

class CmsReviewContentAdapterImpl implements AdapterAbstraction.Interface {
    constructor(private modelsCache: ModelsCache.Interface) {}

    canHandle(namespace: string): boolean {
        return CmsNamespace.parse(namespace) !== null;
    }

    getContentUrl(ref: ReviewContentRef): string {
        const namespace = CmsNamespace.parse(ref.namespace);
        if (!namespace) {
            throw new Error(`Invalid app name: "${ref.namespace}".`);
        }
        const modelId = namespace.modelId;
        const encodedModelId = encodeURIComponent(modelId);
        const encodedRevisionId = encodeURIComponent(ref.targetRevisionId);
        const path = Routes.ContentEntries.List.path.replace(":modelId", encodedModelId);

        return `${path}?id=${encodedRevisionId}`;
    }

    getContentTypeLabel(contentTypeId: string): string | null {
        const model = this.modelsCache.getItem(item => item.modelId === contentTypeId);

        if (!model) {
            return null;
        }

        return model.name;
    }

    renderContentTypeIcon(contentTypeId: string): React.ReactNode {
        const model = this.modelsCache.getItem(item => item.modelId === contentTypeId);
        return renderModelIconOrFallback(model, contentTypeId);
    }
}

export const CmsReviewContentAdapter = AdapterAbstraction.createImplementation({
    implementation: CmsReviewContentAdapterImpl,
    dependencies: [ModelsCache]
});
