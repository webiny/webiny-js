import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { HiddenFields } from "~/admin/domain/HiddenFields.js";
import type { FieldAccessRule } from "~/admin/domain/HiddenFields.js";
import type { PermissionedField } from "~/admin/domain/HiddenFields.js";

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
    fieldId,
    ...overrides
});

const always = (): boolean => true;
const never = (): boolean => false;

describe("which fields are withheld", () => {
    it("withholds a field the reader has no access to", () => {
        const hide = [rule()];
        const fields = [field("title"), field("salary", { rules: hide })];

        const hidden = HiddenFields.fromModelFields(fields, always);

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

        const hidden = HiddenFields.fromModelFields(fields, always);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("ignores a rule that is not about access at all", () => {
        /*
         * `condition` rules drive conditional visibility from other field values. Treating one as
         * a permission would hide a field from everybody the moment its condition was false.
         */
        const condition = [rule({ type: "condition" })];
        const fields = [field("bonus", { rules: condition })];

        const hidden = HiddenFields.fromModelFields(fields, always);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("leaves the decision about the identity to the caller", () => {
        /*
         * Whether a rule applies to this reader is the CMS's judgement. A second implementation
         * here could disagree with the form standing next to the timeline.
         */
        const hide = [rule()];
        const fields = [field("salary", { rules: hide })];

        const hidden = HiddenFields.fromModelFields(fields, never);

        expect(hidden.isEmpty()).toBe(true);
    });

    it("reaches fields nested inside an object", () => {
        const hide = [rule()];
        const secret = field("secret", { rules: hide });
        const fields = [field("hero", { settings: { fields: [secret] } })];

        const hidden = HiddenFields.fromModelFields(fields, always);

        expect(hidden.identity()).toBe("secret");
    });

    it("reaches fields inside a dynamic zone's templates", () => {
        const hide = [rule()];
        const secret = field("secret", { rules: hide });
        const fields = [field("blocks", { settings: { templates: [{ fields: [secret] }] } })];

        const hidden = HiddenFields.fromModelFields(fields, always);

        expect(hidden.identity()).toBe("secret");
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
