// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StepDrawerLayout } from "./StepDrawerLayout.js";
import { createTestFormModelFactory } from "~/admin/editor/testing/createTestFormModelFactory.js";

describe("getStepLevelWarnings", () => {
    it("keeps the step's own warning lines in order", () => {
        const lines = StepDrawerLayout.levelWarnings([
            { text: "Legal has no members.", severity: "warning" },
            { text: "Rule 1: The folder no longer exists.", severity: "warning", ruleId: "r1" },
            { text: "Rule 2: Legal is not a reviewing team.", severity: "error", ruleId: "r2" },
            { text: "Compliance has no members.", severity: "warning" }
        ]);

        expect(lines).toEqual(["Legal has no members.", "Compliance has no members."]);
    });

    it("never turns an error line into a warning", () => {
        expect(StepDrawerLayout.levelWarnings([{ text: "Broken.", severity: "error" }])).toEqual(
            []
        );
    });
});

const createTabbedForm = () => {
    return createTestFormModelFactory().create({
        fields: registry => {
            return {
                title: registry.text().label("Title"),
                note: registry.text().label("Note")
            };
        },
        layout: layout => [
            layout
                .tabs("tabs")
                .tab("general", tab => {
                    tab.label("General").layout(inner => [inner.row("title")]);
                })
                .tab("assignment", tab => {
                    tab.label("Assignment").layout(inner => [inner.row("note")]);
                })
        ]
    });
};

describe("getActiveTabId", () => {
    it("is null with no form", () => {
        expect(StepDrawerLayout.activeTabId(null)).toBeNull();
    });

    it("is null for a form without tabs", () => {
        const form = createTestFormModelFactory().create({
            fields: registry => {
                return { title: registry.text().label("Title") };
            }
        });

        expect(StepDrawerLayout.activeTabId(form.vm)).toBeNull();
    });

    it("is the first tab of a fresh form", () => {
        const form = createTabbedForm();

        expect(StepDrawerLayout.activeTabId(form.vm)).toBe("general");
    });

    it("follows the tab the form activates", () => {
        const form = createTabbedForm();

        form.focusField("note");

        expect(StepDrawerLayout.activeTabId(form.vm)).toBe("assignment");
    });
});

describe("getFormFieldPath", () => {
    it("maps the step fields and the config fields of the three forms", () => {
        expect(StepDrawerLayout.formFieldPath("title")).toBe("title");
        expect(StepDrawerLayout.formFieldPath("color")).toBe("color");
        expect(StepDrawerLayout.formFieldPath("notifications")).toBe("notifications");
        expect(StepDrawerLayout.formFieldPath("config.teams")).toBe("teams");
        expect(StepDrawerLayout.formFieldPath("config.automationId")).toBe("automationId");
        expect(StepDrawerLayout.formFieldPath("config.instructions")).toBe("instructions");
        expect(StepDrawerLayout.formFieldPath("config.model")).toBe("model");
        expect(StepDrawerLayout.formFieldPath("config.tools")).toBe("tools");
    });

    it("maps a setting path under settings", () => {
        expect(StepDrawerLayout.formFieldPath("config.settings.url")).toBe("settings.url");
        expect(StepDrawerLayout.formFieldPath("config.settings.headers.0.name")).toBe(
            "settings.headers.0.name"
        );
    });

    it("maps a zod path under config.teams to the teams field", () => {
        expect(StepDrawerLayout.formFieldPath("config.teams.0")).toBe("teams");
    });

    it("is null for a field with no form field", () => {
        expect(StepDrawerLayout.formFieldPath(null)).toBeNull();
        expect(StepDrawerLayout.formFieldPath("")).toBeNull();
        expect(StepDrawerLayout.formFieldPath("id")).toBeNull();
        expect(StepDrawerLayout.formFieldPath("type")).toBeNull();
        expect(StepDrawerLayout.formFieldPath("config.settings")).toBeNull();
        expect(StepDrawerLayout.formFieldPath("config.assignment")).toBeNull();
        expect(StepDrawerLayout.formFieldPath("config.somethingElse")).toBeNull();
    });

    it("maps the assignment fields", () => {
        expect(StepDrawerLayout.formFieldPath("config.assignment.strategy")).toBe(
            "assignment.strategy"
        );
        expect(StepDrawerLayout.formFieldPath("config.assignment.allowManualPick")).toBe(
            "assignment.allowManualPick"
        );
        expect(StepDrawerLayout.formFieldPath("config.assignment.rules")).toBe("assignment.rules");
        expect(StepDrawerLayout.formFieldPath("config.assignment.rules.target")).toBe(
            "assignment.rules"
        );
        expect(StepDrawerLayout.formFieldPath("config.assignment.rules.target.id")).toBe(
            "assignment.rules"
        );
        expect(StepDrawerLayout.formFieldPath("config.assignment.rules.conditions.folder.id")).toBe(
            "assignment.rules"
        );
    });
});

describe("getStepErrorTab", () => {
    const error = (field: string) => {
        return { field, message: "Wrong.", ruleId: null };
    };

    it("sends rule and assignment fields to the Assignment tab", () => {
        expect(StepDrawerLayout.errorTab([error("config.assignment.rules.target")])).toBe(
            "assignment"
        );
        expect(StepDrawerLayout.errorTab([error("config.assignment.strategy")])).toBe("assignment");
        expect(StepDrawerLayout.errorTab([error("config.assignment.allowManualPick")])).toBe(
            "assignment"
        );
    });

    it("sends the other fields that have a form field to the General tab", () => {
        for (const field of [
            "title",
            "color",
            "notifications",
            "config.teams",
            "config.teams.0",
            "config.automationId",
            "config.settings.url",
            "config.instructions",
            "config.model",
            "config.tools"
        ]) {
            expect(StepDrawerLayout.errorTab([error(field)])).toBe("general");
        }
    });

    it("names no tab for an error shown at the top and for no error", () => {
        expect(StepDrawerLayout.errorTab([error("")])).toBeNull();
        expect(StepDrawerLayout.errorTab([error("id")])).toBeNull();
        expect(StepDrawerLayout.errorTab([error("config.settings")])).toBeNull();
        expect(StepDrawerLayout.errorTab([error("config.assignment")])).toBeNull();
        expect(StepDrawerLayout.errorTab([error("config.assignment.somethingElse")])).toBeNull();
        expect(StepDrawerLayout.errorTab([])).toBeNull();
    });

    it("takes the tab of the first error that has one", () => {
        expect(
            StepDrawerLayout.errorTab([error(""), error("config.assignment.rules.target")])
        ).toBe("assignment");
        expect(
            StepDrawerLayout.errorTab([error("title"), error("config.assignment.rules.target")])
        ).toBe("general");
    });
});
