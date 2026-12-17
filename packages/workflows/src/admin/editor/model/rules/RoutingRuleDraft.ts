import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RuleFolderValue } from "~/admin/editor/model/assignment/RuleFolderValue.js";
import type { RuleTargetValue } from "~/admin/editor/model/assignment/RuleTargetValue.js";
import type { ReferenceLabel } from "./ReferenceLabel.js";
import type { RuleReferences } from "./RuleReferences.js";

export class RoutingRuleDraft {
    private static readonly ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

    private static readonly SUFFIX_LENGTH = 12;

    private static readonly UNKNOWN_ITEM = "Unknown item";

    private constructor(private readonly rule: RuleValue) {}

    public static from(rule: RuleValue): RoutingRuleDraft {
        return new RoutingRuleDraft(rule);
    }

    public static create(teamIds: string[], existingIds: string[]): RuleValue {
        const id = RoutingRuleDraft.newId(existingIds);
        const firstTeamId = teamIds[0];

        return {
            id,
            requesterUserId: null,
            requesterTeamId: null,
            folder: null,
            target: firstTeamId === undefined ? null : { type: "team", id: firstTeamId },
            preserved: {}
        };
    }

    public static newId(existing: string[]): string {
        let id = `r${RoutingRuleDraft.createSuffix()}`;
        while (existing.includes(id)) {
            id = `r${RoutingRuleDraft.createSuffix()}`;
        }
        return id;
    }

    public describe(references: RuleReferences, stepTeamIds?: string[]): string {
        const conditions = this.describeConditions(references);
        const prefix = this.describePrefix(conditions);
        const target = RoutingRuleDraft.describeTarget(this.rule.target, references, stepTeamIds);

        return `${prefix} → ${target}`;
    }

    public hasPreservedConditions(): boolean {
        const conditions = this.rule.preserved.conditions;
        if (conditions === undefined) {
            return false;
        }
        return !RoutingRuleDraft.isRecord(conditions) || Object.keys(conditions).length > 0;
    }

    public static isTargetOutsideTeams(
        target: RuleTargetValue,
        stepTeamIds: string[],
        references: RuleReferences
    ): boolean {
        if (target.type === "user") {
            const reference = references.users.get(target.id);
            if (reference === undefined || reference.state !== "found") {
                return false;
            }
            const teamIds = references.userTeamIds.get(target.id);
            if (teamIds === undefined) {
                return false;
            }
            return !teamIds.some(id => stepTeamIds.includes(id));
        }
        const reference = references.teams.get(target.id);
        if (reference === undefined || reference.state !== "found") {
            return false;
        }
        return !stepTeamIds.includes(target.id);
    }

    private static createSuffix(): string {
        let suffix = "";
        for (let index = 0; index < RoutingRuleDraft.SUFFIX_LENGTH; index++) {
            const position = Math.floor(Math.random() * RoutingRuleDraft.ALPHABET.length);
            suffix += RoutingRuleDraft.ALPHABET.charAt(position);
        }
        return suffix;
    }

    private static getLabel(map: ReadonlyMap<string, ReferenceLabel>, id: string): string {
        const reference = map.get(id);
        return reference === undefined ? RoutingRuleDraft.UNKNOWN_ITEM : reference.label;
    }

    private static describeFolder(folder: RuleFolderValue, references: RuleReferences): string {
        const reference = references.folders.get(folder.id);
        let text = RoutingRuleDraft.UNKNOWN_ITEM;
        if (reference !== undefined) {
            text = reference.label;
        }
        if (reference !== undefined && reference.state === "deleted") {
            text = "a deleted folder";
        }
        if (reference !== undefined && reference.state === "restricted") {
            text = "a restricted folder";
        }
        const subfolders = folder.includeDescendants ? " (incl. subfolders)" : "";

        return `content is in ${text}${subfolders}`;
    }

    private describeConditions(references: RuleReferences): string[] {
        const rule = this.rule;
        const conditions: string[] = [];
        if (rule.requesterUserId !== null) {
            const name = RoutingRuleDraft.getLabel(references.users, rule.requesterUserId);
            conditions.push(`requester is ${name}`);
        }
        if (rule.requesterTeamId !== null) {
            const name = RoutingRuleDraft.getLabel(references.teams, rule.requesterTeamId);
            conditions.push(`requester is in ${name}`);
        }
        if (rule.folder !== null) {
            const folder = RoutingRuleDraft.describeFolder(rule.folder, references);
            conditions.push(folder);
        }
        return conditions;
    }

    private static describeTarget(
        target: RuleTargetValue | null,
        references: RuleReferences,
        stepTeamIds: string[] | undefined
    ): string {
        if (target === null) {
            return "(no target)";
        }
        let text = `${RoutingRuleDraft.getLabel(references.teams, target.id)} team pool`;
        if (target.type === "user") {
            text = RoutingRuleDraft.getLabel(references.users, target.id);
        }
        if (
            stepTeamIds !== undefined &&
            RoutingRuleDraft.isTargetOutsideTeams(target, stepTeamIds, references)
        ) {
            return `${text} (not in reviewing teams)`;
        }
        return text;
    }

    private describePrefix(conditions: string[]): string {
        const hasOthers = this.hasPreservedConditions();
        if (conditions.length > 0) {
            const others = hasOthers ? " and other conditions" : "";
            return `If ${conditions.join(" and ")}${others}`;
        }
        if (hasOthers) {
            return "If other conditions match";
        }
        return "Always";
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
