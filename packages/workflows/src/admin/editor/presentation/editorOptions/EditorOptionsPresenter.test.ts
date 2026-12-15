// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/admin";
import { createStepTypes } from "~/admin/editor/testing/draftFixtures.js";
import { createEditorPresenterSetup } from "~/admin/editor/testing/editorPresenterSetup.js";

describe("EditorOptionsPresenter: load (R269, R275, R281)", () => {
    it("loads every list and reports each as ready", async () => {
        const { editorOptions, listAiModels } = createEditorPresenterSetup();

        await editorOptions.load();

        const options = editorOptions.vm;
        expect(options.stepTypes.status).toBe("ready");
        expect(options.stepTypes.items.map(item => item.type)).toEqual([
            "review",
            "ai",
            "automation"
        ]);
        expect(options.automations).toMatchObject({ status: "ready" });
        expect(options.automations.items.map(item => item.id)).toEqual(["send-webhook"]);
        expect(options.transports.items.map(item => item.id)).toEqual(["e-mail"]);
        expect(options.aiModels).toMatchObject({ status: "ready" });
        expect(options.aiModels.items.map(item => item.id)).toEqual(["openai/gpt-4o"]);
        expect(options.aiTools.items.map(item => item.name)).toEqual(["readContent"]);
        expect(listAiModels.execute).toHaveBeenCalledTimes(1);
    });

    it("never asks for AI models or tools when the AI step type is unavailable", async () => {
        const { editorOptions, listStepTypes, listAiModels } = createEditorPresenterSetup();
        const stepTypes = createStepTypes().map(item => {
            return item.type === "ai" ? { ...item, available: false } : item;
        });
        listStepTypes.execute.mockResolvedValue(Result.ok(stepTypes));

        await editorOptions.load();

        expect(listAiModels.execute).not.toHaveBeenCalled();
        expect(editorOptions.vm.aiModels.status).toBe("ready");
    });
});
