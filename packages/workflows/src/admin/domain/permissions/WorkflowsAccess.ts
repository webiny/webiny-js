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
