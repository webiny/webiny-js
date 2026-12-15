// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { createFakeContentAdapter } from "@webiny/workflows/admin/editor/testing/fakeReviewContentAdapter.js";
import { WbReviewContentAdapter } from "~/admin/features/gateway/WbReviewContentAdapter/abstractions.js";
import { WbWorkflowEditorAppAdapter } from "./abstractions.js";
import { WbWorkflowEditorMountingFeature } from "./feature.js";

const contentAdapter = createFakeContentAdapter();

const createContainer = () => {
    const container = new Container();
    container.registerInstance(WbReviewContentAdapter, contentAdapter);
    WbWorkflowEditorMountingFeature.register(container);

    return { container };
};

describe("WbWorkflowEditorMountingFeature", () => {
    it("resolves only the app adapter for the view: no use case in the plugin pass (R349, R354)", () => {
        const { container } = createContainer();

        const resolved = WbWorkflowEditorMountingFeature.resolve(container);

        expect(Object.keys(resolved)).toEqual(["app"]);
        expect(resolved.app.appKind).toBe("wb");
        expect(resolved.app.contentAdapter).toBe(contentAdapter);
    });

    it("registers the adapter as a singleton", () => {
        const { container } = createContainer();

        const first = container.resolve(WbWorkflowEditorAppAdapter);
        const second = container.resolve(WbWorkflowEditorAppAdapter);

        expect(first).toBe(second);
    });
});
