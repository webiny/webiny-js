// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createAiStep } from "~/admin/editor/testing/draftFixtures.js";
import { createAutomationStep } from "~/admin/editor/testing/draftFixtures.js";
import { createReviewStep } from "~/admin/editor/testing/draftFixtures.js";
import { createStepTypes } from "~/admin/editor/testing/draftFixtures.js";
import { createEditorStepType } from "~/admin/editor/testing/editorFixtures.js";
import { StepType } from "./StepType.js";

const withoutAiEditor = () => {
    return createStepTypes().map(item => {
        return item.type === "ai" ? { ...item, configSchema: null } : item;
    });
};

const withoutReview = () => {
    return createStepTypes().map(item => {
        return item.type === "review"
            ? { ...item, available: false, unavailableReason: "Teams are not enabled." }
            : item;
    });
};

describe("StepType.label (D98)", () => {
    it("uses the UI names for the three known types", () => {
        const types = createStepTypes();

        expect(StepType.from("review", types).label).toBe("People");
        expect(StepType.from("automation", types).label).toBe("Automation");
        expect(StepType.from("ai", types).label).toBe("AI");
    });

    it("uses the server title for an unknown type, then the type id", () => {
        const types = [
            ...createStepTypes(),
            {
                type: "custom",
                title: "Custom check",
                available: true,
                unavailableReason: null,
                configSchema: null
            }
        ];

        expect(StepType.from("custom", types).label).toBe("Custom check");
        expect(StepType.from("other", types).label).toBe("other");
        expect(StepType.from("custom").label).toBe("custom");
    });

    it("uses the title sent with the step when the screen has no step type list", () => {
        expect(StepType.withTitle("custom", "Translate").label).toBe("Translate");
        expect(StepType.withTitle("custom", null).label).toBe("custom");
        expect(StepType.withTitle("custom", undefined).label).toBe("custom");
        expect(StepType.withTitle("review", "Review").label).toBe("People");
    });
});

describe("StepType.iconName", () => {
    it("maps the three known types and gives every other type one neutral icon", () => {
        expect(StepType.from("review").iconName).toBe("group");
        expect(StepType.from("automation").iconName).toBe("bolt");
        expect(StepType.from("ai").iconName).toBe("auto_awesome");
        expect(StepType.from("custom").iconName).toBe("extension");
        expect(StepType.withTitle("other", "Other").iconName).toBe("extension");
    });
});

describe("StepType.kind (R270)", () => {
    it("maps the three built-in types and treats anything else as unknown", () => {
        expect(StepType.from("review").kind).toBe("review");
        expect(StepType.from("automation").kind).toBe("automation");
        expect(StepType.from("ai").kind).toBe("ai");
        expect(StepType.from("custom-check").kind).toBe("unknown");
    });
});

describe("StepType.isEditable (R275)", () => {
    it("needs the ai row to be available and to have a config schema", () => {
        expect(StepType.from("ai", createStepTypes()).isEditable()).toBe(true);
        expect(StepType.from("ai", withoutAiEditor()).isEditable()).toBe(false);
        const unavailable = createStepTypes().map(item => {
            return item.type === "ai" ? { ...item, available: false } : item;
        });
        expect(StepType.from("ai", unavailable).isEditable()).toBe(false);
        expect(StepType.from("ai", []).isEditable()).toBe(false);
    });
});

describe("StepType.isAvailable (R290)", () => {
    it("is true when the review row is available", () => {
        const types = [createEditorStepType({ type: "review" })];

        expect(StepType.from("review", types).isAvailable()).toBe(true);
    });

    it("is false when the review row is listed as not available", () => {
        const types = [
            createEditorStepType({
                type: "review",
                available: false,
                unavailableReason: "Teams are not enabled."
            })
        ];

        expect(StepType.from("review", types).isAvailable()).toBe(false);
    });

    it("is true when the list has no review row (the list did not load)", () => {
        const types = [createEditorStepType({ type: "ai", available: false })];

        expect(StepType.from("review", []).isAvailable()).toBe(true);
        expect(StepType.from("review", types).isAvailable()).toBe(true);
    });
});

describe("StepType.isReadOnly (R270, R275, QBZ-47)", () => {
    it("is false for People and Automation steps", () => {
        const types = createStepTypes();

        expect(StepType.from(createReviewStep().type, types).isReadOnly()).toBe(false);
        expect(StepType.from(createAutomationStep().type, types).isReadOnly()).toBe(false);
    });

    it("is false for an AI step while the AI editor exists", () => {
        expect(StepType.from(createAiStep().type, createStepTypes()).isReadOnly()).toBe(false);
    });

    it("is true for an AI step without the AI editor", () => {
        expect(StepType.from(createAiStep().type, withoutAiEditor()).isReadOnly()).toBe(true);
    });

    it("is true for a step of an unknown type", () => {
        expect(StepType.from("custom", createStepTypes()).isReadOnly()).toBe(true);
    });

    it("is true for a People step while the review row is unavailable (R309)", () => {
        expect(StepType.from("review", withoutReview()).isReadOnly()).toBe(true);
    });

    it("keeps Automation and AI steps editable while teams are off (R309)", () => {
        expect(StepType.from("automation", withoutReview()).isReadOnly()).toBe(false);
        expect(StepType.from("ai", withoutReview()).isReadOnly()).toBe(false);
    });
});
