import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { RuleFolderValue } from "~/admin/editor/model/assignment/RuleFolderValue.js";
import type { RuleTargetValue } from "~/admin/editor/model/assignment/RuleTargetValue.js";
import type { ReferenceLabel } from "./ReferenceLabel.js";
import type { RuleReferences } from "./RuleReferences.js";

export class RoutingRuleDraft {
    private static readonly ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

    private static readonly SUFFIX_LENGTH = 12;

    private static readonly UNKNOWN_ITEM = "Unknown item";

    /*
     * A new rule (R296): no conditions and the pool of the first reviewing team as its target, or no
     * target when the step has no teams. The design preselects a member of that team; that needs a
     * member lookup before the card appears, so the pool is the default (one pick from a person).
     */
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

    /*
     * The only generator of rule ids (R294): `r` and 12 random lowercase alphanumeric characters,
     * retried until the id is not among `existing`. Called when a rule is added, and at load for a
     * stored rule that has no usable id (R314); never on reorder.
     */
    public static newId(existing: string[]): string {
        let id = `r${RoutingRuleDraft.createSuffix()}`;
        while (existing.includes(id)) {
            id = `r${RoutingRuleDraft.createSuffix()}`;
        }
        return id;
    }

    /*
     * The restricted folder's `Remove` (QBZ-15): the folder condition goes, and with it the subfolders
     * flag, which the folder value holds. The rest of the rule stays.
     */
    public static clearFolder(rule: RuleValue): RuleValue {
        return { ...rule, folder: null };
    }

    /*
     * The one-line summary of a rule (the design's `ruleSummary`, R313): `If requester is in Marketing
     * and content is in /Campaigns (incl. subfolders) → Ivan Horvat`, or `Always → Legal team pool`.
     * The clause for conditions the editor cannot show is copy gap 11. With `stepTeamIds`, a target
     * outside the reviewing teams is marked `(not in reviewing teams)`, as the target picker shows it.
     */
    public static describe(
        rule: RuleValue,
        references: RuleReferences,
        stepTeamIds?: string[]
    ): string {
        const conditions = RoutingRuleDraft.describeConditions(rule, references);
        const prefix = RoutingRuleDraft.describePrefix(rule, conditions);
        const target = RoutingRuleDraft.describeTarget(rule.target, references, stepTeamIds);

        return `${prefix} → ${target}`;
    }

    /*
     * Whether a rule's resolved target is outside the reviewing teams (R299, R307): a found user whose
     * known teams hold none of `stepTeamIds`, or a found team that is not one of them. A deleted or
     * unresolved target, and a user whose teams are unknown, is not. Pure.
     */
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

    /*
     * True when the rule holds a stored condition the editor cannot show (R313): `modelId`, an unknown
     * key or a malformed editable condition. A summary must not read `Always` for such a rule.
     */
    public static hasPreservedConditions(rule: RuleValue): boolean {
        const conditions = rule.preserved.conditions;
        if (conditions === undefined) {
            return false;
        }
        return !RoutingRuleDraft.isRecord(conditions) || Object.keys(conditions).length > 0;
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

    private static describeConditions(rule: RuleValue, references: RuleReferences): string[] {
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
        // The same mark as the target picker's label (R307).
        if (
            stepTeamIds !== undefined &&
            RoutingRuleDraft.isTargetOutsideTeams(target, stepTeamIds, references)
        ) {
            return `${text} (not in reviewing teams)`;
        }
        return text;
    }

    private static describePrefix(rule: RuleValue, conditions: string[]): string {
        const hasOthers = RoutingRuleDraft.hasPreservedConditions(rule);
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
