// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Result } from "@webiny/feature/admin";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { ListModelsUseCase } from "@webiny/app-headless-cms/features/model/listModels/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { createFakeContentAdapter } from "@webiny/workflows/admin/editor/testing/fakeReviewContentAdapter.js";
import { CmsReviewContentAdapter } from "~/admin/features/gateway/CmsReviewContentAdapter/abstractions.js";
import { ModelIcon } from "~/admin/utils/ModelIcon.js";
import type { ModelIconProps } from "~/admin/utils/ModelIcon.js";
import { MODEL } from "~/admin/testing/models.js";
import { CmsWorkflowEditorAppAdapter as AdapterAbstraction } from "./abstractions.js";
import { CmsWorkflowEditorAppAdapter } from "./CmsWorkflowEditorAppAdapter.js";

interface FontAwesomeElementProps {
    icon: string[];
}

interface RenderedIconProps {
    label: string;
    icon: React.ReactElement<FontAwesomeElementProps>;
}

const resolveModelIcon = (node: React.ReactNode): React.ReactElement<RenderedIconProps> => {
    if (!React.isValidElement<ModelIconProps>(node)) {
        throw new Error("The model icon is not an element.");
    }
    const icon = ModelIcon(node.props);
    if (!React.isValidElement<RenderedIconProps>(icon)) {
        throw new Error("The model icon did not render an icon.");
    }
    return icon;
};

const createModel = (modelId: string, name: string, icon: string): CmsModel => {
    return { ...MODEL, modelId, name, icon };
};

const contentAdapter = createFakeContentAdapter();

const createAdapter = (models: CmsModel[]) => {
    const cache = new ListCache<CmsModel>("modelId");
    // Mirrors `ListModelsRepository`: the first call fills the cache, later calls serve it.
    const execute = vi.fn<ListModelsUseCase.Interface["execute"]>(async () => {
        if (!cache.hasItems()) {
            cache.setItems(models);
        }
        return Result.ok(cache.getItems());
    });
    const container = new Container();
    container.registerInstance(ModelsCache, cache);
    container.registerInstance(ListModelsUseCase, { execute });
    container.registerInstance(CmsReviewContentAdapter, contentAdapter);
    container.register(CmsWorkflowEditorAppAdapter);
    const adapter = container.resolve(AdapterAbstraction);

    return { adapter, execute };
};

describe("CmsWorkflowEditorAppAdapter", () => {
    it("describes the CMS app", () => {
        const { adapter } = createAdapter([]);

        expect(adapter.appKind).toBe("cms");
        expect(adapter.panelLabel).toBe("Content models");
        expect(adapter.appliesToLabel).toBe("CMS");
        expect(adapter.contentAdapter).toBe(contentAdapter);
    });

    it("lists the models on init", async () => {
        const model = createModel("article", "Article", "fas/newspaper");
        const { adapter, execute } = createAdapter([model]);

        await adapter.init();

        expect(execute).toHaveBeenCalledTimes(1);
    });

    it("does not reject when the models cannot be listed, renders no icon and retries on the next init", async () => {
        const model = createModel("article", "Article", "fas/newspaper");
        const { adapter, execute } = createAdapter([model]);
        execute.mockResolvedValueOnce(Result.fail(new DomainError({ message: "Not authorized." })));

        await expect(adapter.init()).resolves.toBeUndefined();
        const before = adapter.renderModelIcon("article");
        await adapter.init();
        const after = adapter.renderModelIcon("article");

        expect(before).toBeNull();
        expect(after).not.toBeNull();
        expect(execute).toHaveBeenCalledTimes(2);
    });

    it("renders the model icon from the cached model", async () => {
        const model = createModel("article", "Article", "fas/newspaper");
        const { adapter } = createAdapter([model]);
        await adapter.init();

        const node = adapter.renderModelIcon("article");

        const element = resolveModelIcon(node);

        expect(element.props.label).toBe("Article");
        expect(element.props.icon.props.icon).toEqual(["fas", "newspaper"]);
    });

    it("renders nothing for a model that is not cached", async () => {
        const { adapter } = createAdapter([createModel("article", "Article", "fas/newspaper")]);
        await adapter.init();

        const node = adapter.renderModelIcon("missing");

        expect(node).toBeNull();
    });

    it("renders the devices_other fallback icon for a model without an icon", async () => {
        const { adapter } = createAdapter([createModel("article", "Article", "")]);
        await adapter.init();

        const node = adapter.renderModelIcon("article");

        const element = resolveModelIcon(node);

        expect(element.props.label).toBe("Article");
        expect(element.props.icon.type).not.toBe(FontAwesomeIcon);
    });

    describe("folders (R292)", () => {
        it("names the folder type of a model cms:<modelId>", () => {
            const { adapter } = createAdapter([]);

            expect(adapter.getFolderType("article")).toBe("cms:article");
            expect(adapter.getFolderType("author")).toBe("cms:author");
        });
    });
});
