import { RoutingRuleDraft } from "~/admin/editor/model/rules/RoutingRuleDraft.js";
import { ASSIGNMENT_STRATEGIES } from "./AssignmentStrategy.js";
import type { AssignmentValue } from "./AssignmentValue.js";
import type { RuleFolderValue } from "./RuleFolderValue.js";
import type { RuleTargetValue } from "./RuleTargetValue.js";
import type { RuleValue } from "./RuleValue.js";
import type { UnreadRule } from "./UnreadRule.js";
import type { RoutingStrategy } from "~/shared/workflow/RoutingStrategy.js";

interface ReadConditions {
    requesterUserId: string | null;
    requesterTeamId: string | null;
    folder: RuleFolderValue | null;
    // Unknown condition keys and malformed editable conditions, kept raw.
    leftover: Record<string, unknown>;
}

interface ReadRules {
    rules: RuleValue[];
    unreadRules: UnreadRule[];
}

export interface DefaultAssignment {
    strategy: "none";
    allowManualPick: false;
    rules: never[];
}

export class StepAssignment {
    private static readonly KNOWN_ASSIGNMENT_KEYS = ["strategy", "allowManualPick", "rules"];

    private static readonly KNOWN_RULE_KEYS = ["id", "conditions", "target"];

    private static readonly KNOWN_CONDITION_KEYS = ["requesterUserId", "requesterTeamId", "folder"];

    /*
     * Parses the stored assignment object (`ReviewConfig.read(...).assignment`) into the typed value
     * (R293, R295, R314). `null` (a step without an assignment) reads as the review defaults. Nothing
     * the editor does not edit is dropped: `StepAssignment.toConfig` writes it back.
     */
    public static read(assignment: Record<string, unknown> | null): AssignmentValue {
        if (assignment === null) {
            return { strategy: "none", allowManualPick: false, rules: [], preserved: {} };
        }

        const preserved = StepAssignment.copyUnknownKeys(
            assignment,
            StepAssignment.KNOWN_ASSIGNMENT_KEYS
        );
        const stored = assignment.strategy;
        let strategy: RoutingStrategy | null = null;
        if (StepAssignment.isAssignmentStrategy(stored)) {
            strategy = stored;
        } else if (stored !== undefined) {
            preserved.strategy = stored;
        }

        // A stored `rules` value that is not a list is kept raw.
        if (assignment.rules !== undefined && !Array.isArray(assignment.rules)) {
            preserved.rules = assignment.rules;
        }

        const read = StepAssignment.readRules(assignment.rules);
        const value: AssignmentValue = {
            strategy,
            allowManualPick: assignment.allowManualPick === true,
            rules: read.rules,
            preserved
        };
        if (read.unreadRules.length > 0) {
            value.unreadRules = read.unreadRules;
        }
        return value;
    }

    /*
     * The stored shape of an assignment (R293, R295): every key and condition the editor does not edit
     * is written back unchanged, an absent optional condition is omitted (never `null`), `conditions`
     * is always an object because the server requires it. Called only by `PeopleStepForm.toPatch`.
     */
    public static toConfig(value: AssignmentValue): Record<string, unknown> {
        const config: Record<string, unknown> = {};
        Object.assign(config, value.preserved);
        if (value.strategy !== null) {
            config.strategy = value.strategy;
        }
        config.allowManualPick = value.allowManualPick;
        // A stored `rules` value that is not a list stays as it was until a rule is added.
        const keepRawRules =
            value.preserved.rules !== undefined &&
            value.rules.length === 0 &&
            (value.unreadRules ?? []).length === 0;
        if (!keepRawRules) {
            config.rules = StepAssignment.rulesToConfig(value);
        }
        return config;
    }

    /*
     * The review config the server requires in full (`research-api.md` gap 9): a step without an
     * assignment gets it. 9a does not edit the assignment (R270), it only creates and carries it.
     */
    public static initial(): DefaultAssignment {
        return { strategy: "none", allowManualPick: false, rules: [] };
    }

    private static isAssignmentStrategy(value: unknown): value is RoutingStrategy {
        return ASSIGNMENT_STRATEGIES.some(strategy => strategy === value);
    }

    private static isNonEmptyString(value: unknown): value is string {
        return typeof value === "string" && value !== "";
    }

    private static copyUnknownKeys(
        source: Record<string, unknown>,
        knownKeys: string[]
    ): Record<string, unknown> {
        const copy: Record<string, unknown> = {};
        for (const key of Object.keys(source)) {
            if (!knownKeys.includes(key)) {
                copy[key] = source[key];
            }
        }
        return copy;
    }

    private static readFolder(value: unknown): RuleFolderValue | null {
        if (!StepAssignment.isRecord(value)) {
            return null;
        }
        const { id, type, includeDescendants } = value;
        if (!StepAssignment.isNonEmptyString(id) || !StepAssignment.isNonEmptyString(type)) {
            return null;
        }
        if (typeof includeDescendants !== "boolean") {
            return null;
        }
        return { id, type, includeDescendants };
    }

    private static readTarget(value: unknown): RuleTargetValue | null {
        if (!StepAssignment.isRecord(value)) {
            return null;
        }
        const { type, id } = value;
        if (!StepAssignment.isNonEmptyString(id)) {
            return null;
        }
        if (type === "user") {
            return { type: "user", id };
        }
        if (type === "team") {
            return { type: "team", id };
        }
        return null;
    }

    // Reads an optional id condition; a present value that is not a usable id is kept raw in `leftover`.
    private static readOptionalId(
        source: Record<string, unknown>,
        key: string,
        leftover: Record<string, unknown>
    ): string | null {
        const value = source[key];
        if (StepAssignment.isNonEmptyString(value)) {
            return value;
        }
        if (value !== undefined) {
            leftover[key] = value;
        }
        return null;
    }

    private static readConditions(value: unknown): ReadConditions {
        const source: Record<string, unknown> = StepAssignment.isRecord(value) ? value : {};
        const leftover = StepAssignment.copyUnknownKeys(
            source,
            StepAssignment.KNOWN_CONDITION_KEYS
        );
        const requesterUserId = StepAssignment.readOptionalId(source, "requesterUserId", leftover);
        const requesterTeamId = StepAssignment.readOptionalId(source, "requesterTeamId", leftover);
        const folder = StepAssignment.readFolder(source.folder);
        if (folder === null && source.folder !== undefined) {
            leftover.folder = source.folder;
        }

        return { requesterUserId, requesterTeamId, folder, leftover };
    }

    private static readRule(source: Record<string, unknown>, id: string): RuleValue {
        const conditions = StepAssignment.readConditions(source.conditions);
        const target = StepAssignment.readTarget(source.target);
        const preserved = StepAssignment.copyUnknownKeys(source, StepAssignment.KNOWN_RULE_KEYS);
        if (Object.keys(conditions.leftover).length > 0) {
            preserved.conditions = conditions.leftover;
        }
        // Conditions that are not an object (a string, a list, null) are kept raw.
        if (source.conditions !== undefined && !StepAssignment.isRecord(source.conditions)) {
            preserved.conditions = source.conditions;
        }
        if (target === null && source.target !== undefined) {
            preserved.target = source.target;
        }

        return {
            id,
            requesterUserId: conditions.requesterUserId,
            requesterTeamId: conditions.requesterTeamId,
            folder: conditions.folder,
            target,
            preserved
        };
    }

    // A stored id is kept when it is usable and not seen yet (R314); every other rule gets a new one.
    private static pickRuleId(
        source: Record<string, unknown>,
        seen: Set<string>,
        taken: string[]
    ): string {
        const stored = source.id;
        if (StepAssignment.isNonEmptyString(stored) && !seen.has(stored)) {
            return stored;
        }
        const created = RoutingRuleDraft.newId(taken);
        taken.push(created);
        return created;
    }

    private static readRules(value: unknown): ReadRules {
        if (!Array.isArray(value)) {
            return { rules: [], unreadRules: [] };
        }
        const sources = value.filter(StepAssignment.isRecord);
        const unreadRules: UnreadRule[] = [];
        for (const [index, entry] of value.entries()) {
            if (!StepAssignment.isRecord(entry)) {
                unreadRules.push({ index, value: entry });
            }
        }
        // Every stored id is reserved first, so a generated id never collides with a later rule's id.
        const taken: string[] = [];
        for (const source of sources) {
            if (StepAssignment.isNonEmptyString(source.id)) {
                taken.push(source.id);
            }
        }

        const seen = new Set<string>();
        const rules: RuleValue[] = [];
        for (const source of sources) {
            const id = StepAssignment.pickRuleId(source, seen, taken);
            seen.add(id);
            const rule = StepAssignment.readRule(source, id);
            rules.push(rule);
        }
        return { rules, unreadRules };
    }

    private static conditionsToConfig(rule: RuleValue): unknown {
        const conditions: Record<string, unknown> = {};
        const preserved = rule.preserved.conditions;
        const edited =
            rule.requesterUserId !== null || rule.requesterTeamId !== null || rule.folder !== null;
        // Stored conditions that are not an object are written back as they were, until a condition is set.
        if (preserved !== undefined && !StepAssignment.isRecord(preserved) && !edited) {
            return preserved;
        }
        if (StepAssignment.isRecord(preserved)) {
            Object.assign(conditions, preserved);
        }
        if (rule.requesterUserId !== null) {
            conditions.requesterUserId = rule.requesterUserId;
        }
        if (rule.requesterTeamId !== null) {
            conditions.requesterTeamId = rule.requesterTeamId;
        }
        if (rule.folder !== null) {
            conditions.folder = {
                id: rule.folder.id,
                type: rule.folder.type,
                includeDescendants: rule.folder.includeDescendants
            };
        }
        return conditions;
    }

    // The rules as stored: the entries the editor cannot read return to their positions.
    private static rulesToConfig(value: AssignmentValue): unknown[] {
        const rules: unknown[] = value.rules.map(StepAssignment.ruleToConfig);
        const unread = [...(value.unreadRules ?? [])].sort((a, b) => a.index - b.index);
        for (const entry of unread) {
            const position = Math.min(entry.index, rules.length);
            rules.splice(position, 0, entry.value);
        }
        return rules;
    }

    private static ruleToConfig(rule: RuleValue): Record<string, unknown> {
        const config: Record<string, unknown> = {};
        // The preserved keys first: the known keys below always win over them.
        Object.assign(config, rule.preserved);
        config.id = rule.id;
        config.conditions = StepAssignment.conditionsToConfig(rule);
        if (rule.target !== null) {
            config.target = { type: rule.target.type, id: rule.target.id };
        }
        return config;
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
