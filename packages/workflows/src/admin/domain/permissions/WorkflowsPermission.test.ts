// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Identity } from "@webiny/app-admin/domain/Identity.js";
import { WorkflowsPermission } from "./WorkflowsPermission.js";
import { createWorkflowsIdentityContext } from "~/admin/review/testing/createWorkflowsIdentityContext.js";

const createIdentity = (permissions: Identity.Permission[]): Identity => {
    return createWorkflowsIdentityContext({ permissions }).getIdentity();
};

describe("WorkflowsPermission (R259)", () => {
    it("grants nothing without permissions", () => {
        expect(WorkflowsPermission.fromIdentity(createIdentity([])).toSet()).toEqual({
            fullAccess: false,
            editor: false,
            reassign: false
        });
    });

    it("grants nothing to an anonymous identity", () => {
        expect(WorkflowsPermission.fromIdentity(Identity.createAnonymous()).toSet()).toEqual({
            fullAccess: false,
            editor: false,
            reassign: false
        });
    });

    it("ignores permissions of other apps", () => {
        const identity = createIdentity([{ name: "cms.*" }, { name: "fm.file", own: true }]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet()).toEqual({
            fullAccess: false,
            editor: false,
            reassign: false
        });
    });

    it("reads editor from one role", () => {
        const identity = createIdentity([{ name: "workflows", editor: true }]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet()).toEqual({
            fullAccess: false,
            editor: true,
            reassign: false
        });
    });

    it("reads reassign from one role", () => {
        const identity = createIdentity([{ name: "workflows", reassign: true }]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet()).toEqual({
            fullAccess: false,
            editor: false,
            reassign: true
        });
    });

    it("merges several roles: one grants editor, another reassign", () => {
        const identity = createIdentity([
            { name: "workflows", editor: true },
            { name: "workflows", reassign: true }
        ]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet()).toEqual({
            fullAccess: false,
            editor: true,
            reassign: true
        });
    });

    it("treats an explicit false as no access", () => {
        const identity = createIdentity([{ name: "workflows", editor: false, reassign: false }]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet()).toEqual({
            fullAccess: false,
            editor: false,
            reassign: false
        });
    });

    it("does not read the string shape the 8a hook compared against", () => {
        const identity = createIdentity([{ name: "workflows", editor: "yes" }]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet().editor).toBe(false);
    });

    it("grants everything to workflows.*", () => {
        const identity = createIdentity([{ name: "workflows.*" }]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet()).toEqual({
            fullAccess: true,
            editor: true,
            reassign: true
        });
    });

    it("grants everything to the * permission", () => {
        const identity = createIdentity([{ name: "*" }]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet()).toEqual({
            fullAccess: true,
            editor: true,
            reassign: true
        });
    });

    it("keeps full access when another role has a narrower workflows entry", () => {
        const identity = createIdentity([
            { name: "workflows", editor: false },
            { name: "workflows.*" }
        ]);

        expect(WorkflowsPermission.fromIdentity(identity).toSet().fullAccess).toBe(true);
        expect(WorkflowsPermission.fromIdentity(identity).toSet().reassign).toBe(true);
    });
});
