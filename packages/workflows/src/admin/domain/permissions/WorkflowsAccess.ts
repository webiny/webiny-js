import { minimatch } from "minimatch";
import type { Permission } from "@webiny/app-admin";
import type { WorkflowsAccessLevel } from "./WorkflowsAccessLevel.js";
import { WORKFLOWS_ACCESS_COPY } from "./workflowsAccessCopy.js";
import { WORKFLOWS_FULL_ACCESS_PERMISSION } from "~/shared/permissions/constants.js";
import { WORKFLOWS_PERMISSION } from "~/shared/permissions/constants.js";
import type { WorkflowsForcePublishScopeData } from "~/shared/permissions/WorkflowsForcePublishScopeData.js";

export interface WorkflowsAccessData {
    level: WorkflowsAccessLevel;
    editor: boolean;
    reassign: boolean;
    forcePublish: WorkflowsForcePublishScopeData[] | null;
    locked: boolean;
}

/*
 * What the role form's Workflows group shows (R333). `editor` and `reassign` are the Custom boxes
 * ("Manage workflows", "Reassign and operate"); Full and No access carry neither. `locked` is true
 * for a `*` or other pattern entry the server matches against `workflows.*`, which the group shows
 * as Full and never changes. `forcePublish` is the Custom "Force publish" box: `null` when unticked,
 * otherwise one scope per app.
 */
export class WorkflowsAccess implements WorkflowsAccessData {
    private static readonly OWNED_KEYS = ["name", "editor", "reassign", "forcePublish"];

    public readonly level: WorkflowsAccessLevel;
    public readonly editor: boolean;
    public readonly reassign: boolean;
    public readonly forcePublish: WorkflowsForcePublishScopeData[] | null;
    public readonly locked: boolean;

    public constructor(data: WorkflowsAccessData) {
        this.level = data.level;
        this.editor = data.editor;
        this.reassign = data.reassign;
        this.forcePublish = data.forcePublish;
        this.locked = data.locked;
    }

    /*
     * Reads the Workflows access from a role's whole permission list (R333, Q60, Q68.5), the way the
     * server and `WorkflowsPermission` read it. The server matches each stored name as a pattern
     * against `workflows.*`, so `*` or any other pattern entry it matches (`workflows*`, `*.*`, `**`)
     * is full access the group cannot change: it reads as Full and locked, checked before the exact
     * name, and the group writes nothing over it. `workflows.*` reads as Full whatever other keys it
     * carries (the legacy `editor: true`). Otherwise every `workflows` entry adds its flags, only
     * `=== true` counting, and the level is Custom even with nothing set (QBZ-77). A value that is not
     * an array reads as No access.
     */
    public static fromPermissions(value: Permission[]): WorkflowsAccess {
        if (!Array.isArray(value)) {
            return new WorkflowsAccess({
                level: "none",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        }

        // `minimatch` throws on a pattern that is not a string, so an entry without a name is skipped.
        const lockedAccess = value.some(entry => {
            if (typeof entry.name !== "string" || entry.name === WORKFLOWS_FULL_ACCESS_PERMISSION) {
                return false;
            }
            return minimatch(WORKFLOWS_FULL_ACCESS_PERMISSION, entry.name);
        });
        if (lockedAccess) {
            return new WorkflowsAccess({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: true
            });
        }

        const fullAccess = value.some(entry => entry.name === WORKFLOWS_FULL_ACCESS_PERMISSION);
        if (fullAccess) {
            return new WorkflowsAccess({
                level: "full",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        }

        const entries = value.filter(entry => entry.name === WORKFLOWS_PERMISSION);
        if (entries.length === 0) {
            return new WorkflowsAccess({
                level: "none",
                editor: false,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        }

        const editor = entries.some(entry => entry.editor === true);
        const reassign = entries.some(entry => entry.reassign === true);

        // Ticked when any entry carries a `forcePublish` list; every entry's scopes add up.
        let forcePublish: WorkflowsForcePublishScopeData[] | null = null;
        for (const entry of entries) {
            if (Array.isArray(entry.forcePublish)) {
                forcePublish = [...(forcePublish ?? []), ...entry.forcePublish];
            }
        }

        return new WorkflowsAccess({
            level: "custom",
            editor,
            reassign,
            forcePublish,
            locked: false
        });
    }

    /*
     * The access after the admin picks another level (R333). Custom starts with only Manage workflows
     * ticked, from No access and from Full alike (the design); Full and No access
     * carry no flags or force publish scopes. The same level, or a locked access (`*`), comes back unchanged.
     */
    public withLevel(level: WorkflowsAccessLevel): WorkflowsAccess {
        if (this.locked || this.level === level) {
            return this;
        }

        if (level === "custom") {
            return new WorkflowsAccess({
                level,
                editor: true,
                reassign: false,
                forcePublish: null,
                locked: false
            });
        }

        return new WorkflowsAccess({
            level,
            editor: false,
            reassign: false,
            forcePublish: null,
            locked: false
        });
    }

    public with(patch: Partial<WorkflowsAccessData>): WorkflowsAccess {
        return new WorkflowsAccess({ ...this, ...patch });
    }

    /*
     * Writes the Workflows access into a role's permission list (R333, Q60). The group owns only the
     * `workflows` and `workflows.*` entries: they are removed, every other entry (also `*`) stays in
     * order, and the new entry is appended. Full is exactly `{ name: "workflows.*" }`. Custom is one
     * `workflows` entry that keeps every other key of the first existing `workflows` entry and carries
     * `editor: true` / `reassign: true` only for ticked boxes and `forcePublish` only when ticked, so Custom with nothing ticked is
     * `{ name: "workflows" }` and reads back as Custom (QBZ-77). A locked access (`*` or another
     * pattern entry the server matches) writes nothing. A value that is not an array starts from an
     * empty list. The input is never mutated.
     */
    public writeTo(value: Permission[]): Permission[] {
        const current: Permission[] = [];
        if (Array.isArray(value)) {
            current.push(...value);
        }

        if (this.locked) {
            return current;
        }

        const existing = current.find(entry => entry.name === WORKFLOWS_PERMISSION);
        const result = current.filter(entry => !WorkflowsAccess.isOwnedEntry(entry));

        if (this.level === "none") {
            return result;
        }

        if (this.level === "full") {
            result.push({ name: WORKFLOWS_FULL_ACCESS_PERMISSION });
            return result;
        }

        const entry: Permission = { name: WORKFLOWS_PERMISSION };
        if (existing) {
            for (const [key, item] of Object.entries(existing)) {
                if (!WorkflowsAccess.OWNED_KEYS.includes(key)) {
                    entry[key] = item;
                }
            }
        }
        if (this.editor) {
            entry.editor = true;
        }
        if (this.reassign) {
            entry.reassign = true;
        }
        if (this.forcePublish !== null) {
            entry.forcePublish = this.forcePublish;
        }
        result.push(entry);

        return result;
    }

    /*
     * The note under the level control (R333, QBZ-77): one per level, two for Custom (nothing ticked,
     * both ticked) and none for Custom with one box ticked.
     */
    public get note(): string | null {
        if (this.level === "none") {
            return WORKFLOWS_ACCESS_COPY.noAccessNote;
        }
        if (this.level === "full") {
            return WORKFLOWS_ACCESS_COPY.fullAccessNote;
        }
        if (this.editor && this.reassign) {
            return WORKFLOWS_ACCESS_COPY.customBothNote;
        }
        if (!this.editor && !this.reassign) {
            return WORKFLOWS_ACCESS_COPY.customNoneNote;
        }
        return null;
    }

    private static isOwnedEntry(entry: Permission): boolean {
        return (
            entry.name === WORKFLOWS_PERMISSION || entry.name === WORKFLOWS_FULL_ACCESS_PERMISSION
        );
    }
}
