// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { ListModelsUseCase } from "@webiny/app-headless-cms/features/model/listModels/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { createFakeContentAdapter } from "@webiny/workflows/admin/editor/testing/fakeReviewContentAdapter.js";
import { CmsReviewContentAdapter } from "~/admin/features/gateway/CmsReviewContentAdapter/abstractions.js";
import { CmsWorkflowEditorAppAdapter } from "./abstractions.js";
import { CmsWorkflowEditorMountingFeature } from "./feature.js";

const contentAdapter = createFakeContentAdapter();

const createContainer = () => {
    const container = new Container();
    container.registerInstance(ModelsCache, new ListCache<CmsModel>("modelId"));
    container.registerInstance(ListModelsUseCase, {
        execute: vi.fn().mockResolvedValue(Result.ok([]))
    });
    container.registerInstance(CmsReviewContentAdapter, contentAdapter);
    CmsWorkflowEditorMountingFeature.register(container);

    return { container };
};

describe("CmsWorkflowEditorMountingFeature", () => {
    it("resolves only the app adapter for the view: no use case in the plugin pass (R349, R354)", () => {
        const { container } = createContainer();

        const resolved = CmsWorkflowEditorMountingFeature.resolve(container);

        expect(Object.keys(resolved)).toEqual(["app"]);
        expect(resolved.app.appKind).toBe("cms");
        expect(resolved.app.contentAdapter).toBe(contentAdapter);
    });

    it("registers the adapter as a singleton", () => {
        const { container } = createContainer();

        const first = container.resolve(CmsWorkflowEditorAppAdapter);
        const second = container.resolve(CmsWorkflowEditorAppAdapter);

        expect(first).toBe(second);
    });
});
