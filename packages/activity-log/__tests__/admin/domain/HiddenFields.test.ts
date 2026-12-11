import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { HiddenFields } from "~/admin/domain/HiddenFields.js";
import type { AccessRuleMatcher } from "~/admin/domain/HiddenFields.js";
import type { FieldAccessRule } from "~/admin/domain/HiddenFields.js";
import type { PermissionedField } from "~/admin/domain/HiddenFields.js";
import type { PermissionedLayout } from "~/admin/domain/HiddenFields.js";

/*
 * Which fields are withheld from a reader who has no access to them.
 *
 * This is presentation rather than access control (the values reach the browser before any of it
 * runs) and the tests are written so they keep meaning when enforcement moves to the API, because
 * what they assert is *what withholding means*, not where it happens.
 */

const rule = (overrides: Partial<FieldAccessRule> = {}): FieldAccessRule => ({
    type: "accessControl",
    action: "hide",
    target: "identity",
    operator: "matches",
    value: "admin:someone",
    ...overrides
});

const field = (fieldId: string, overrides: Partial<PermissionedField> = {}): PermissionedField => ({
    id: `${fieldId}-id`,
    fieldId,
    ...overrides
});

const always: AccessRuleMatcher = { matches: () => true };
const never: AccessRuleMatcher = { matches: () => false };
/** Matches only rules naming this value, so one test can hold a rule that applies and one that doesn't. */
const naming = (value: string): AccessRuleMatcher => ({ matches: rule => rule.value === value });

const tabs = (
    tabsOverrides: { rules?: FieldAccessRule[] },
    ...tabList: { rules?: FieldAccessRule[]; layout: PermissionedLayout }[]
) => ({ type: "tabs", ...tabsOverrides, tabs: tabList });

describe("which fields are withheld", () => {
    it("withholds a field the reader has no access to", () => {
        const hide = [rule()];
        const fields = [field("title"), field("salary", { rules: hide })];

        const hidden = HiddenFields.fromModel({ fields }, always);

        expect(hidden.has("salary")).toBe(true);
        expect(hidden.has("title")).toBe(false);
        expect(hidden.identity()).toBe("salary");
    });

    it("does not withhold a read-only field", () => {
        /*
         * The editor offers two levels and they answer different questions. "Viewer (read-only)"
         * means the reader may see the value and not edit it: a summary quoting it discloses
         * nothing the entry does not already show them.
         */
        const disable = [rule({ action: "disable" })];
        const fields = [field("salary", { rules: disable })];

        const hidden = HiddenFields.fromModel({ fields }, always);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("ignores a rule that is not about access at all", () => {
        /*
         * `condition` rules drive conditional visibility from other field values. Treating one as
         * a permission would hide a field from everybody the moment its condition was false.
         */
        const condition = [rule({ type: "condition" })];
        const fields = [field("bonus", { rules: condition })];

        const hidden = HiddenFields.fromModel({ fields }, always);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("leaves the decision about the identity to the caller", () => {
        /*
         * Whether a rule applies to this reader is the CMS's judgement. A second implementation
         * here could disagree with the form standing next to the timeline.
         */
        const hide = [rule()];
        const fields = [field("salary", { rules: hide })];

        const hidden = HiddenFields.fromModel({ fields }, never);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("reaches fields nested inside an object", () => {
        const hide = [rule()];
        const secret = field("secret", { rules: hide });
        const fields = [field("hero", { settings: { fields: [secret] } })];

        const hidden = HiddenFields.fromModel({ fields }, always);

        expect(hidden.identity()).toBe("secret");
    });

    it("reaches fields inside a dynamic zone's templates", () => {
        const hide = [rule()];
        const secret = field("secret", { rules: hide });
        const fields = [field("blocks", { settings: { templates: [{ fields: [secret] }] } })];

        const hidden = HiddenFields.fromModel({ fields }, always);

        expect(hidden.identity()).toBe("secret");
    });
});

describe("which fields a hidden tab withholds", () => {
    /*
     * The form passes a tab's rules, and its tabs block's, down to every row placed in it, so a
     * field the reader can't open the tab of is as hidden as one with a rule of its own.
     */

    it("withholds the fields placed in a tab hidden from the reader", () => {
        const hide = [rule()];
        const fields = [field("title"), field("salary")];
        const layout = [
            [tabs({}, { layout: [["title-id"]] }, { rules: hide, layout: [["salary-id"]] })]
        ];

        const hidden = HiddenFields.fromModel({ fields, layout }, always);

        expect(hidden.identity()).toBe("salary");
    });

    it("withholds every tab's fields when the whole tabs block is hidden", () => {
        const hide = [rule()];
        const fields = [field("title"), field("salary"), field("intro")];
        const layout = [
            ["intro-id"],
            [tabs({ rules: hide }, { layout: [["title-id"]] }, { layout: [["salary-id"]] })]
        ];

        const hidden = HiddenFields.fromModel({ fields, layout }, always);

        expect(hidden.identity()).toBe("salary|title");
    });

    it("withholds fields in a tab nested inside a hidden one", () => {
        const hide = [rule()];
        const fields = [field("salary")];
        const inner = tabs({}, { layout: [["salary-id"]] });
        const layout = [[tabs({}, { rules: hide, layout: [[inner]] })]];

        const hidden = HiddenFields.fromModel({ fields, layout }, always);

        expect(hidden.identity()).toBe("salary");
    });

    it("leaves a tab's fields alone when its rule names someone else", () => {
        const elsewhere = [rule({ value: "admin:someone-else" })];
        const fields = [field("salary")];
        const layout = [[tabs({}, { rules: elsewhere, layout: [["salary-id"]] })]];
        const matcher = naming("admin:someone");

        const hidden = HiddenFields.fromModel({ fields, layout }, matcher);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("leaves a tab's fields alone when its rule only makes them read-only", () => {
        const fields = [field("salary")];
        const readOnly = [rule({ action: "disable" })];
        const layout = [[tabs({}, { rules: readOnly, layout: [["salary-id"]] })]];

        const hidden = HiddenFields.fromModel({ fields, layout }, always);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("hides nothing for a rule on a separator or an alert", () => {
        // Those rules hide the separator or alert itself, not the rows after it.
        const hide = [rule()];
        const fields = [field("salary")];
        const layout = [[{ type: "separator", rules: hide }], ["salary-id"]];

        const hidden = HiddenFields.fromModel({ fields, layout }, always);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("reads an object field's own layout", () => {
        const hide = [rule()];
        const secret = field("secret");
        const settings = {
            fields: [secret],
            layout: [[tabs({}, { rules: hide, layout: [["secret-id"]] })]]
        };
        const fields = [field("hero", { settings })];

        const hidden = HiddenFields.fromModel({ fields }, always);

        expect(hidden.identity()).toBe("secret");
    });

    it("reads a dynamic zone template's own layout", () => {
        const hide = [rule()];
        const secret = field("secret");
        const template = {
            fields: [secret],
            layout: [[tabs({}, { rules: hide, layout: [["secret-id"]] })]]
        };
        const fields = [field("blocks", { settings: { templates: [template] } })];

        const hidden = HiddenFields.fromModel({ fields }, always);

        expect(hidden.identity()).toBe("secret");
    });

    it("matches a layout cell to a field of its own level only", () => {
        const hide = [rule()];
        // A layout names fields by their `id`, which is unique only among one level's fields.
        const nested = field("secret", { id: "shared-id" });
        const fields = [
            field("title", { id: "shared-id" }),
            field("hero", { settings: { fields: [nested] } })
        ];
        const layout = [[tabs({}, { rules: hide, layout: [["shared-id"]] })]];

        const hidden = HiddenFields.fromModel({ fields, layout }, always);

        expect(hidden.identity()).toBe("title");
    });
});

describe("which changes a withheld field touches", () => {
    it("touches a change to the field itself", () => {
        const hidden = HiddenFields.of(["salary"]);

        expect(hidden.touches("salary")).toBe(true);
        expect(hidden.touches("title")).toBe(false);
    });

    it("touches a change nested inside it, or a change to a field nested under that name", () => {
        const hidden = HiddenFields.of(["salary"]);

        expect(hidden.touches("salary.amount")).toBe(true);
        expect(hidden.touches("hero.salary")).toBe(true);
    });
});
