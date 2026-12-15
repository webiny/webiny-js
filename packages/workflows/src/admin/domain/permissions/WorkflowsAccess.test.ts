// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Permission } from "@webiny/app-admin";
import { WorkflowsAccess } from "./WorkflowsAccess.js";
import type { WorkflowsAccessData } from "./WorkflowsAccess.js";
import { WORKFLOWS_ACCESS_COPY } from "./workflowsAccessCopy.js";

const NONE = new WorkflowsAccess({
    level: "none",
    editor: false,
    reassign: false,
    forcePublish: null,
    locked: false
});
const FULL = new WorkflowsAccess({
    level: "full",
    editor: false,
    reassign: false,
    forcePublish: null,
    locked: false
});
const LOCKED = new WorkflowsAccess({
    level: "full",
    editor: false,
    reassign: false,
    forcePublish: null,
    locked: true
});
const CUSTOM_NONE = new WorkflowsAccess({
    level: "custom",
    editor: false,
    reassign: false,
    forcePublish: null,
    locked: false
});
const CUSTOM_EDITOR = new WorkflowsAccess({
    level: "custom",
    editor: true,
    reassign: false,
    forcePublish: null,
    locked: false
});
const CUSTOM_REASSIGN = new WorkflowsAccess({
    level: "custom",
    editor: false,
    reassign: true,
    forcePublish: null,
    locked: false
});
const CUSTOM_BOTH = new WorkflowsAccess({
    level: "custom",
    editor: true,
    reassign: true,
    forcePublish: null,
    locked: false
});

describe("WorkflowsAccess", () => {
    describe("fromPermissions (R333, Q60, Q68.5)", () => {
        it("reads an empty list as No access", () => {
            const access = WorkflowsAccess.fromPermissions([]);

            expect(access).toEqual({
                level: "none",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads a list without workflows entries as No access", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "cms.*" },
                { name: "fm.file", rwd: "r" }
            ]);

            expect(access).toEqual({
                level: "none",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it.each([
            ["null", null],
            ["undefined", undefined],
            ["an object", { name: "workflows.*" }]
        ])("reads a value that is not an array (%s) as No access", (_label, raw) => {
            const notAList = raw as unknown as Permission[];

            const access = WorkflowsAccess.fromPermissions(notAList);

            expect(access).toEqual({
                level: "none",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads a * entry (the API key form) as Full and locked", () => {
            const access = WorkflowsAccess.fromPermissions([{ name: "*" }]);

            expect(access).toEqual({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: true
            });
        });

        it("keeps * locked when workflows entries sit next to it", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "workflows", editor: true },
                { name: "*" },
                { name: "workflows.*" }
            ]);

            expect(access).toEqual({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: true
            });
        });

        it.each([["workflows*"], ["*.*"], ["**"]])(
            "reads a %s entry the server matches against workflows.* as Full and locked",
            name => {
                const access = WorkflowsAccess.fromPermissions([{ name }]);

                expect(access).toEqual({
                    level: "full",
                    editor: false,
                    reassign: false,
                    forcePublish: null,
                    locked: true
                });
            }
        );

        it("keeps a workflows* entry locked next to the legacy workflows.* entry", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "workflows*" },
                { name: "workflows.*", editor: true }
            ]);

            expect(access).toEqual({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: true
            });
        });

        it.each([["cms.*"], ["workflowsX"]])("does not lock for a %s entry", name => {
            const access = WorkflowsAccess.fromPermissions([{ name }]);

            expect(access).toEqual({
                level: "none",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads an entry without a name without throwing", () => {
            const nameless = { editor: true } as unknown as Permission;

            const access = WorkflowsAccess.fromPermissions([
                nameless,
                { name: "workflows", reassign: true }
            ]);

            expect(access).toEqual({
                level: "custom",
                editor: false,
                reassign: true,
                forcePublish: null,
                locked: false
            });
        });

        it("reads { name: workflows.* } as Full", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "cms.*" },
                { name: "workflows.*" }
            ]);

            expect(access).toEqual({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads the legacy { name: workflows.*, editor: true } as Full", () => {
            const access = WorkflowsAccess.fromPermissions([{ name: "workflows.*", editor: true }]);

            expect(access).toEqual({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads workflows.* as Full even next to a workflows entry with flags", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "workflows", editor: true },
                { name: "workflows.*" }
            ]);

            expect(access).toEqual({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads a workflows entry with nothing set as Custom with nothing ticked (QBZ-77)", () => {
            const access = WorkflowsAccess.fromPermissions([{ name: "workflows" }]);

            expect(access).toEqual({
                level: "custom",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads editor: true as Custom with Manage workflows ticked", () => {
            const access = WorkflowsAccess.fromPermissions([{ name: "workflows", editor: true }]);

            expect(access).toEqual({
                level: "custom",
                editor: true,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads reassign: true as Custom with Reassign and operate ticked", () => {
            const access = WorkflowsAccess.fromPermissions([{ name: "workflows", reassign: true }]);

            expect(access).toEqual({
                level: "custom",
                editor: false,
                reassign: true,
                forcePublish: null,
                locked: false
            });
        });

        it("reads both flags as Custom with both ticked", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "workflows", editor: true, reassign: true }
            ]);

            expect(access).toEqual({
                level: "custom",
                editor: true,
                reassign: true,
                forcePublish: null,
                locked: false
            });
        });

        it("reads string flags such as yes as not set (only true counts)", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "workflows", editor: "yes", reassign: "yes" }
            ]);

            expect(access).toEqual({
                level: "custom",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("combines the flags of several workflows entries", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "workflows", editor: true },
                { name: "cms.*" },
                { name: "workflows", reassign: true }
            ]);

            expect(access).toEqual({
                level: "custom",
                editor: true,
                reassign: true,
                forcePublish: null,
                locked: false
            });
        });

        it("reads an unrecognised workflows entry by its flags (Q68.5)", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "workflows", editor: true, accessLevel: "full", teams: ["t1"] }
            ]);

            expect(access).toEqual({
                level: "custom",
                editor: true,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("does not own other workflows names such as workflows.read", () => {
            const access = WorkflowsAccess.fromPermissions([
                { name: "workflows.read", editor: true }
            ]);

            expect(access).toEqual({
                level: "none",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("reads the force publish scopes of every workflows entry, null when none has them", () => {
            const first = [{ app: "cms", targets: ["article"] }];
            const second = [{ app: "wb", targets: ["*"] }];

            const ticked = WorkflowsAccess.fromPermissions([
                { name: "workflows", forcePublish: first },
                { name: "workflows", forcePublish: second }
            ]);
            const unticked = WorkflowsAccess.fromPermissions([{ name: "workflows", editor: true }]);

            expect(ticked.forcePublish).toEqual([...first, ...second]);
            expect(unticked.forcePublish).toBeNull();
        });
    });

    describe("withLevel (R333)", () => {
        it("starts Custom from No access with only Manage workflows ticked", () => {
            const access = NONE.withLevel("custom");

            expect(access).toEqual({
                level: "custom",
                editor: true,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("starts Custom from Full with only Manage workflows ticked", () => {
            const access = FULL.withLevel("custom");

            expect(access).toEqual({
                level: "custom",
                editor: true,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("drops the flags when Custom becomes Full", () => {
            const access = CUSTOM_EDITOR.withLevel("full");

            expect(access).toEqual({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("drops the flags when Custom becomes No access", () => {
            const access = CUSTOM_EDITOR.withLevel("none");

            expect(access).toEqual({
                level: "none",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        });

        it("switches No access to Full and Full to No access", () => {
            const full = NONE.withLevel("full");
            const none = FULL.withLevel("none");

            expect(full).toEqual(FULL);
            expect(none).toEqual(NONE);
        });

        it("returns the same access for the same level", () => {
            const access = CUSTOM_EDITOR.withLevel("custom");

            expect(access).toBe(CUSTOM_EDITOR);
        });

        it("returns a locked access unchanged", () => {
            const access = LOCKED.withLevel("custom");

            expect(access).toBe(LOCKED);
        });

        it("clears the force publish scopes when the level changes", () => {
            const ticked = CUSTOM_EDITOR.with({ forcePublish: [{ app: "wb", targets: ["*"] }] });

            const full = ticked.withLevel("full");
            const none = ticked.withLevel("none");

            expect(full.forcePublish).toBeNull();
            expect(none.forcePublish).toBeNull();
        });
    });

    describe("writeTo (R333, Q60)", () => {
        it("writes exactly { name: workflows.* } for Full, appended after the other entries", () => {
            const cms: Permission = { name: "cms.*" };

            const result = FULL.writeTo([cms]);

            expect(result).toEqual([{ name: "cms.*" }, { name: "workflows.*" }]);
            const written = result[1];
            expect(Object.keys(written)).toEqual(["name"]);
        });

        it("drops the legacy editor: true when Full is written again", () => {
            const result = FULL.writeTo([{ name: "workflows.*", editor: true }, { name: "cms.*" }]);

            expect(result).toEqual([{ name: "cms.*" }, { name: "workflows.*" }]);
        });

        it("replaces a Custom entry with the Full entry", () => {
            const result = FULL.writeTo([{ name: "workflows", editor: true }]);

            expect(result).toEqual([{ name: "workflows.*" }]);
        });

        it("removes every workflows and workflows.* entry for No access and keeps the others in order", () => {
            const cms: Permission = { name: "cms.*" };
            const files: Permission = { name: "fm.file", rwd: "r" };
            const value: Permission[] = [
                cms,
                { name: "workflows", editor: true },
                files,
                { name: "workflows.*" },
                { name: "workflows", reassign: true }
            ];

            const result = NONE.writeTo(value);

            expect(result).toEqual([{ name: "cms.*" }, { name: "fm.file", rwd: "r" }]);
            expect(result[0]).toBe(cms);
            expect(result[1]).toBe(files);
        });

        it("writes Custom with both ticked as one workflows entry with both flags", () => {
            const result = CUSTOM_BOTH.writeTo([{ name: "workflows.*" }]);

            expect(result).toEqual([{ name: "workflows", editor: true, reassign: true }]);
        });

        it("writes only the ticked flag and no key for the unticked one", () => {
            const result = CUSTOM_EDITOR.writeTo([
                { name: "workflows", editor: true, reassign: true }
            ]);

            expect(result).toEqual([{ name: "workflows", editor: true }]);
            const entry = result[0];
            expect("reassign" in entry).toBe(false);
        });

        it("writes Reassign and operate alone", () => {
            const result = CUSTOM_REASSIGN.writeTo([]);

            expect(result).toEqual([{ name: "workflows", reassign: true }]);
        });

        it("writes Custom with nothing ticked as exactly { name: workflows }", () => {
            const result = CUSTOM_NONE.writeTo([{ name: "cms.*" }]);

            expect(result).toEqual([{ name: "cms.*" }, { name: "workflows" }]);
            const entry = result[1];
            expect(Object.keys(entry)).toEqual(["name"]);
        });

        it("reads an empty Custom back as Custom with nothing ticked (QBZ-77)", () => {
            const written = CUSTOM_NONE.writeTo([]);

            const access = WorkflowsAccess.fromPermissions(written);

            expect(access).toEqual(CUSTOM_NONE);
        });

        it("reads every written level back as the same access", () => {
            const levels: WorkflowsAccess[] = [
                NONE,
                FULL,
                CUSTOM_EDITOR,
                CUSTOM_REASSIGN,
                CUSTOM_BOTH
            ];

            for (const level of levels) {
                const written = level.writeTo([{ name: "cms.*" }]);
                const access = WorkflowsAccess.fromPermissions(written);

                expect(access).toEqual(level);
            }
        });

        it("writes and reads back the force publish scopes of a ticked Custom", () => {
            const forcePublish = [
                { app: "cms", targets: ["article"] },
                { app: "wb", targets: ["*"] }
            ];
            const access = CUSTOM_EDITOR.with({ forcePublish });

            const result = access.writeTo([{ name: "cms.*" }]);

            expect(result).toEqual([
                { name: "cms.*" },
                { name: "workflows", editor: true, forcePublish }
            ]);
            expect(WorkflowsAccess.fromPermissions(result)).toEqual(access);
        });

        it("drops the stored force publish scopes when the box is unticked", () => {
            const value: Permission[] = [
                { name: "workflows", editor: true, forcePublish: [{ app: "wb", targets: ["*"] }] }
            ];

            const result = CUSTOM_EDITOR.writeTo(value);

            expect(result).toEqual([{ name: "workflows", editor: true }]);
        });

        it("keeps the other keys of the first workflows entry on Custom", () => {
            const value: Permission[] = [
                { name: "workflows", editor: true, reassign: true, teams: ["t1"] },
                { name: "workflows", other: 1 }
            ];

            const result = CUSTOM_EDITOR.writeTo(value);

            expect(result).toEqual([{ name: "workflows", teams: ["t1"], editor: true }]);
        });

        it("removes string flags of the existing entry and writes booleans", () => {
            const result = CUSTOM_REASSIGN.writeTo([
                { name: "workflows", editor: "yes", reassign: "no" }
            ]);

            expect(result).toEqual([{ name: "workflows", reassign: true }]);
        });

        it("does not copy the keys of a workflows.* entry into Custom", () => {
            const result = CUSTOM_NONE.writeTo([{ name: "workflows.*", editor: true }]);

            expect(result).toEqual([{ name: "workflows" }]);
        });

        it("keeps other workflows names such as workflows.read untouched", () => {
            const read: Permission = { name: "workflows.read", editor: true };

            const result = FULL.writeTo([read, { name: "workflows" }]);

            expect(result).toEqual([
                { name: "workflows.read", editor: true },
                { name: "workflows.*" }
            ]);
            expect(result[0]).toBe(read);
        });

        it("keeps a * entry in place on a write that is not locked", () => {
            const result = NONE.writeTo([{ name: "*" }, { name: "workflows.*" }]);

            expect(result).toEqual([{ name: "*" }]);
        });

        it("writes nothing over a locked access: a copy of the list, unchanged", () => {
            const value: Permission[] = [{ name: "*" }, { name: "workflows", editor: true }];

            const result = LOCKED.writeTo(value);

            expect(result).toEqual([{ name: "*" }, { name: "workflows", editor: true }]);
            expect(result).not.toBe(value);
        });

        it("keeps a workflows* entry and the whole list unchanged over a locked access", () => {
            const value: Permission[] = [{ name: "workflows*" }, { name: "workflows.*" }];

            const result = LOCKED.writeTo(value);

            expect(result).toEqual([{ name: "workflows*" }, { name: "workflows.*" }]);
        });

        it("starts from an empty list when the value is not an array", () => {
            const notAList = null as unknown as Permission[];

            const result = FULL.writeTo(notAList);

            expect(result).toEqual([{ name: "workflows.*" }]);
        });

        it("never mutates the input list or its entries", () => {
            const value: Permission[] = [
                { name: "cms.*" },
                { name: "workflows", editor: true, teams: ["t1"] }
            ];
            const before = structuredClone(value);

            CUSTOM_REASSIGN.writeTo(value);
            FULL.writeTo(value);
            NONE.writeTo(value);

            expect(value).toEqual(before);
        });
    });

    const createAccess = (overrides: Partial<WorkflowsAccessData>): WorkflowsAccess => {
        return new WorkflowsAccess({
            level: "custom",
            editor: false,
            reassign: false,
            forcePublish: null,
            locked: false,
            ...overrides
        });
    };

    describe("note (R333, QBZ-77)", () => {
        it("explains No access", () => {
            const access = createAccess({ level: "none" });

            expect(access.note).toBe(
                "People with this role can’t manage workflows or operate reviews."
            );
        });

        it("explains Full access, also when it is locked by *", () => {
            const full = createAccess({ level: "full" });
            const locked = createAccess({ level: "full", locked: true });

            expect(full.note).toBe(
                "People with this role can manage workflows, reassign reviewers and operate reviews."
            );
            expect(locked.note).toBe(
                "People with this role can manage workflows, reassign reviewers and operate reviews."
            );
        });

        it("explains Custom with nothing ticked", () => {
            const access = createAccess({});

            expect(access.note).toBe(
                "With nothing selected, this role has the same access as No access."
            );
        });

        it("explains Custom with both ticked", () => {
            const access = createAccess({ editor: true, reassign: true });

            expect(access.note).toBe(
                "Same as Full access today. Full access also gets workflow permissions added in later versions; Custom doesn't."
            );
        });

        it("has no note for Custom with one box ticked", () => {
            const editor = createAccess({ editor: true });
            const reassign = createAccess({ reassign: true });

            expect(editor.note).toBeNull();
            expect(reassign.note).toBeNull();
        });

        it("keeps the group copy verbatim (R333, Copy gap 1)", () => {
            expect(WORKFLOWS_ACCESS_COPY).toEqual({
                title: "Workflows",
                description: "Publishing workflows for CMS and Website Builder",
                levelLabel: "Workflows access",
                noAccess: "No access",
                fullAccess: "Full access",
                custom: "Custom",
                editorLabel: "Manage workflows",
                editorDescription:
                    "Create and edit workflows, manage reviewer exclusions, and use routing tools such as Test routing.",
                reassignLabel: "Reassign and operate",
                reassignDescription:
                    "Reassign reviewers, restart failed automated steps, and cancel reviews requested by others.",
                forcePublishLabel: "Force publish",
                forcePublishDescription:
                    "Publish without an approved review. Admins confirm in the Publish dialog; API keys publish directly.",
                noAccessNote: "People with this role can’t manage workflows or operate reviews.",
                fullAccessNote:
                    "People with this role can manage workflows, reassign reviewers and operate reviews.",
                customNoneNote:
                    "With nothing selected, this role has the same access as No access.",
                customBothNote:
                    "Same as Full access today. Full access also gets workflow permissions added in later versions; Custom doesn't.",
                reviewingNote:
                    "Reviewing is not a permission. Anyone in a step’s reviewing teams who can read the content can review it."
            });
        });
    });
});
