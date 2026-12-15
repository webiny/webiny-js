// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createAutomationStep } from "~/admin/editor/testing/draftFixtures.js";
import { createWebhookAutomation } from "~/admin/editor/testing/draftFixtures.js";
import { createAutomationDefinition } from "~/admin/editor/testing/editorFixtures.js";
import { createReviewStep } from "~/admin/editor/testing/draftFixtures.js";
import { createTestFormModelFactory } from "~/admin/editor/testing/createTestFormModelFactory.js";
import { AutomationStepForm } from "./AutomationStepForm.js";
import { STEP_FORM_RENDERER } from "./stepFormRendererNames.js";
import type { JsonSchema } from "@webiny/app-admin";

const WEBHOOK = createWebhookAutomation();

const createForm = (definition = WEBHOOK) => {
    return createTestFormModelFactory().create(AutomationStepForm.build({ definition }));
};

// Task 8's automation step with the title and Notify via the common-field assertions below expect.
const automationStep = (settings: unknown = { url: "https://x.test", timeout: 30 }) => {
    return createAutomationStep({
        id: "step-1",
        title: "Legal sign-off",
        notificationIds: ["e-mail"],
        config: { automationId: "send-webhook", settings }
    });
};

describe("buildAutomationStepForm (R270, R274)", () => {
    it("has the common fields, the automation cards, the settings and Notify via, in order", () => {
        const form = createForm();
        const names = form.vm.layout.flatMap(node => {
            return node.type === "row" ? node.fields.map(field => field.name) : [node.type];
        });

        expect(names).toEqual([
            "title",
            "color",
            "description",
            "automationId",
            "settings",
            "notifications"
        ]);
    });

    it("describes the automation field and the Automation description placeholder", () => {
        const form = createForm();

        expect(form.field("automationId").vm.label).toBe("Automation");
        expect(form.field("automationId").vm.renderer).toBe(STEP_FORM_RENDERER.automations);
        expect(form.field("description").vm.placeholder).toBe(
            "What this automation does. Shown to the requester and reviewers."
        );
    });

    it("generates the settings from the schema under a Settings heading with its sub line", () => {
        const form = createForm();
        const settings = form.field("settings").vm;
        const rendererSettings = settings.rendererSettings as {
            itemDescription: (data: Record<string, unknown>) => string;
        };

        expect(settings.label).toBe("Settings");
        expect(form.field("settings.url").vm.label).toBe("URL");
        expect(form.field("settings.timeout").vm.label).toBe("Timeout (seconds)");
        expect(rendererSettings.itemDescription({})).toBe("Fields defined by Send webhook.");
    });

    it("has no settings field for a definition with no settings schema, or no definition", () => {
        const slack = createAutomationDefinition({ id: "post-to-slack", settingsSchema: null });

        expect(() => createForm(slack).field("settings")).toThrow();
        expect(() => {
            createTestFormModelFactory()
                .create(AutomationStepForm.build({ definition: null }))
                .field("settings");
        }).toThrow();
    });

    it("requires an automation, as the server does", async () => {
        const form = createTestFormModelFactory().create(
            AutomationStepForm.build({ definition: null })
        );
        const automation = form.field("automationId");

        expect(await automation.validate({ force: true })).toBe(false);
        expect(automation.vm.validation.message).toBe("Choose an automation.");

        automation.setValue("post-to-webhook");

        expect(await automation.validate({ force: true })).toBe(true);
    });

    it("requires a setting with the design message {Label} is required. (R276)", async () => {
        const form = createForm();
        const url = form.field("settings.url");

        expect(await url.validate({ force: true })).toBe(false);
        expect(url.vm.validation.message).toBe("URL is required.");

        url.setValue("https://x.test");

        expect(await url.validate({ force: true })).toBe(true);
    });

    it("validates a setting after each edit (QBZ-13)", async () => {
        const form = createForm();

        form.field("settings.url").vm.onChange("https://x.test");
        form.field("settings.url").vm.onChange("");

        await vi.waitFor(() => {
            expect(form.field("settings.url").vm.validation.message).toBe("URL is required.");
        });
    });

    it("loads a step with its settings without becoming dirty", () => {
        const form = createForm();

        form.setData(AutomationStepForm.toFormData(automationStep(), WEBHOOK), { dirty: false });

        expect(form.isDirty).toBe(false);
        expect(form.getData().automationId).toBe("send-webhook");
        expect(form.field("settings.url").getValue()).toBe("https://x.test");
    });
});

describe("getAutomationFormData", () => {
    it("reads the stored automation id and turns the settings into form data", () => {
        const data = AutomationStepForm.toFormData(automationStep(), WEBHOOK);

        expect(data.automationId).toBe("send-webhook");
        expect(data.settings).not.toBeNull();
        expect(data.title).toBe("Legal sign-off");
    });

    it("has no settings form data when there is no schema", () => {
        const slack = createAutomationDefinition({ settingsSchema: null });

        expect(AutomationStepForm.toFormData(automationStep(), slack).settings).toBeNull();
        expect(AutomationStepForm.toFormData(automationStep(), null).settings).toBeNull();
    });

    it("reads a step with no automation as null", () => {
        const step = createReviewStep({ type: "automation", config: {} });

        expect(AutomationStepForm.toFormData(step, null).automationId).toBeNull();
    });
});

describe("getAutomationStepPatch (R270, Review Focus 3)", () => {
    it("writes exactly the Automation config keys: automationId and settings", () => {
        // A stored key the editor does not know is not written back.
        const step = createAutomationStep({
            id: "step-1",
            config: {
                automationId: "send-webhook",
                settings: { url: "https://x.test", timeout: 30 },
                legacy: 1
            }
        });
        const values = AutomationStepForm.toFormData(step, WEBHOOK);

        const patch = AutomationStepForm.toPatch(step, values, WEBHOOK);

        expect(patch.config).toEqual({
            automationId: "send-webhook",
            settings: { url: "https://x.test", timeout: 30 }
        });
    });

    it("writes the edited settings", () => {
        const step = automationStep({ url: "https://x.test" });
        const values = AutomationStepForm.toFormData(step, WEBHOOK);
        const settings = { ...values.settings, url: "https://y.test" };

        const patch = AutomationStepForm.toPatch(step, { ...values, settings }, WEBHOOK);

        expect(patch.config).toEqual({
            automationId: "send-webhook",
            settings: { url: "https://y.test" }
        });
    });

    it("keeps the stored settings of the same automation when the definition has no settings schema", () => {
        const slack = createAutomationDefinition({ id: "post-to-slack", settingsSchema: null });
        const step = createReviewStep({
            type: "automation",
            config: { automationId: "post-to-slack", settings: { anything: "kept" } }
        });

        const patch = AutomationStepForm.toPatch(
            step,
            AutomationStepForm.toFormData(step, slack),
            slack
        );

        expect(patch.config).toEqual({
            automationId: "post-to-slack",
            settings: { anything: "kept" }
        });
    });

    it("starts a switched step with empty settings (QBZ-14)", () => {
        const slack = createAutomationDefinition({ id: "post-to-slack", settingsSchema: null });
        const step = automationStep({ url: "https://x.test" });

        const patch = AutomationStepForm.toPatch(
            step,
            { ...AutomationStepForm.toFormData(step, slack), automationId: "post-to-slack" },
            slack
        );

        expect(patch.config).toEqual({ automationId: "post-to-slack", settings: {} });
    });

    it("writes an empty id for a step with no automation, and empty settings when none are stored", () => {
        const step = createReviewStep({ type: "automation", config: {} });

        const patch = AutomationStepForm.toPatch(
            step,
            AutomationStepForm.toFormData(step, null),
            null
        );

        expect(patch.config).toEqual({ automationId: "", settings: {} });
    });

    it("includes the common fields", () => {
        const step = automationStep();

        const patch = AutomationStepForm.toPatch(
            step,
            AutomationStepForm.toFormData(step, WEBHOOK),
            WEBHOOK
        );

        expect(patch.title).toBe("Legal sign-off");
        expect(patch.notificationIds).toEqual(["e-mail"]);
    });
});

const SLACK = createAutomationDefinition({
    id: "post-to-slack",
    name: "Post to Slack",
    models: ["cms.*"],
    settingsSchema: null
});

const PAGES_ONLY = createAutomationDefinition({
    id: "translate-page",
    name: "Translate page",
    models: ["wb.page"],
    settingsSchema: null
});

describe("getSchemaDescription (R274)", () => {
    it("reads the top-level description", () => {
        expect(AutomationStepForm.schemaDescription(WEBHOOK.settingsSchema)).toBe(
            "Sends the review and content to a URL when this step is reached."
        );
    });

    it("is null for no schema, no description or a blank one", () => {
        expect(AutomationStepForm.schemaDescription(null)).toBeNull();
        expect(AutomationStepForm.schemaDescription({ type: "object" })).toBeNull();
        expect(
            AutomationStepForm.schemaDescription({ type: "object", description: "" })
        ).toBeNull();
    });
});

describe("hasTeamSetting (R271, R284)", () => {
    it("is true when a top-level setting carries the team ui hint", () => {
        const schema: JsonSchema = {
            type: "object",
            properties: { owner: { type: "string", ui: "team" }, url: { type: "string" } }
        };

        expect(AutomationStepForm.hasTeamSetting(schema)).toBe(true);
    });

    it("is false for a schema without it, no schema or an odd schema", () => {
        expect(AutomationStepForm.hasTeamSetting(createWebhookAutomation().settingsSchema)).toBe(
            false
        );
        expect(AutomationStepForm.hasTeamSetting(null)).toBe(false);
        expect(AutomationStepForm.hasTeamSetting({ type: "string" })).toBe(false);
    });
});

describe("getAutomationCards (D35, R274)", () => {
    it("lists the definitions covering the model, with the schema description", () => {
        const cards = AutomationStepForm.cards({
            definitions: [WEBHOOK, SLACK, PAGES_ONLY],
            namespace: "cms.article",
            selectedId: null
        });

        expect(cards).toEqual([
            {
                id: "send-webhook",
                name: "Send webhook",
                description: "Sends the review and content to a URL when this step is reached."
            },
            { id: "post-to-slack", name: "Post to Slack", description: null }
        ]);
    });

    it("also lists the stored definition when it does not cover the model", () => {
        const cards = AutomationStepForm.cards({
            definitions: [WEBHOOK, PAGES_ONLY],
            namespace: "cms.article",
            selectedId: "translate-page"
        });

        expect(cards.map(card => card.id)).toEqual(["send-webhook", "translate-page"]);
    });

    it("is empty when nothing covers the model", () => {
        expect(
            AutomationStepForm.cards({
                definitions: [PAGES_ONLY],
                namespace: "cms.article",
                selectedId: null
            })
        ).toEqual([]);
    });
});

describe("a null namespace (R284)", () => {
    it("covers nothing, except the stored definition, and words the empty text for the model", () => {
        const cards = AutomationStepForm.cards({
            definitions: [WEBHOOK, SLACK],
            namespace: null,
            selectedId: "post-to-slack"
        });

        expect(cards.map(card => card.id)).toEqual(["post-to-slack"]);
        expect(AutomationStepForm.emptyText(null)).toBe(
            "No automations are available for this model."
        );
    });
});

describe("getAutomationEmptyText (R269)", () => {
    it("names the model in the CMS and pages in the Website Builder", () => {
        expect(AutomationStepForm.emptyText("cms.article")).toBe(
            "No automations are available for this model."
        );
        expect(AutomationStepForm.emptyText("wb.page")).toBe(
            "No automations are available for pages."
        );
    });
});

describe("buildSwitchConfirmation (QBZ-14)", () => {
    it("builds the design texts", () => {
        expect(
            AutomationStepForm.switchConfirmation({
                nextName: "Post to Slack",
                currentName: "Send webhook"
            })
        ).toEqual({
            title: "Switch to “Post to Slack”?",
            body: "The settings for Send webhook are cleared. The change applies when you save the workflow.",
            cancelLabel: "Cancel",
            confirmLabel: "Switch automation"
        });
    });
});

describe("hasUserSetting (R285)", () => {
    it("is true when a top-level setting carries the user ui hint", () => {
        const schema: JsonSchema = {
            type: "object",
            properties: { owner: { type: "string", ui: "user" } }
        };

        expect(AutomationStepForm.hasUserSetting(schema)).toBe(true);
    });

    it("is false for no schema and for settings without the hint", () => {
        const teamOnly: JsonSchema = {
            type: "object",
            properties: { owner: { type: "string", ui: "team" } }
        };

        expect(AutomationStepForm.hasUserSetting(null)).toBe(false);
        expect(AutomationStepForm.hasUserSetting(teamOnly)).toBe(false);
    });
});
