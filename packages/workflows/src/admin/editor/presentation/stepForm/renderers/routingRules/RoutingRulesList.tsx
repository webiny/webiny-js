import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { Button } from "@webiny/admin-ui";
import { FormComponentDescription } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import type { FormModel } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { RoutingRuleList } from "~/admin/editor/model/rules/RoutingRuleList.js";
import { RoutingRuleDraft } from "~/admin/editor/model/rules/RoutingRuleDraft.js";
import type { RulePatch } from "~/admin/editor/model/rules/RulePatch.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import { ASSIGNMENT_FORM_MESSAGES } from "../../assignmentFormMessages.js";
import type { RuleMoveRequest } from "./RuleMoveRequest.js";
import { RuleCard } from "./RuleCard.js";
import { RulesEmptyNote } from "./RulesEmptyNote.js";

const TITLE_ID = "assignment-rules-title";

export interface RoutingRulesListProps {
    field: FormModel.FieldVM;
}

export const RoutingRulesList = createReactiveComponent(function RoutingRulesList({
    field
}: RoutingRulesListProps) {
    const { presenter: drawer } = useFeature(StepDrawerPresenterFeature);
    const { assignment, ruleIssues, ruleErrors } = drawer.vm;
    const rules = RoutingRuleList.read(field.value);
    const readOnly = field.disabled;
    const rootRef = useRef<HTMLDivElement>(null);
    const moveRequestRef = useRef<RuleMoveRequest | null>(null);
    const announceTimerRef = useRef<number | null>(null);
    const [announcement, setAnnouncement] = useState("");
    const orderKey = rules.map(rule => rule.id).join("|");

    useEffect(() => {
        const request = moveRequestRef.current;
        const root = rootRef.current;
        if (request === null || root === null) {
            return;
        }
        const index = rules.findIndex(rule => rule.id === request.ruleId);
        if (index === -1) {
            return;
        }
        moveRequestRef.current = null;
        const moved = ASSIGNMENT_FORM_MESSAGES.ruleMoved(index + 1, rules.length);
        setAnnouncement("");
        if (announceTimerRef.current !== null) {
            window.clearTimeout(announceTimerRef.current);
        }
        announceTimerRef.current = window.setTimeout(() => {
            announceTimerRef.current = null;
            setAnnouncement(moved);
        }, 0);

        let label: string = ASSIGNMENT_FORM_MESSAGES.moveRuleDown;
        if (request.direction === "up") {
            label = ASSIGNMENT_FORM_MESSAGES.moveRuleUp;
        }
        const reachedFirst = request.direction === "up" && index === 0;
        const reachedLast = request.direction === "down" && index === rules.length - 1;
        if (reachedFirst) {
            label = ASSIGNMENT_FORM_MESSAGES.moveRuleDown;
        }
        if (reachedLast) {
            label = ASSIGNMENT_FORM_MESSAGES.moveRuleUp;
        }

        const cards = root.querySelectorAll("[data-rule-id]");
        for (const card of Array.from(cards)) {
            if (card.getAttribute("data-rule-id") === request.ruleId) {
                const button = card.querySelector<HTMLElement>(`[aria-label="${label}"]`);
                button?.focus();
                return;
            }
        }
    }, [orderKey]);

    // A pending timer must not set state after the list unmounts.
    useEffect(() => {
        return () => {
            if (announceTimerRef.current !== null) {
                window.clearTimeout(announceTimerRef.current);
            }
        };
    }, []);

    const commit = (next: RuleValue[]) => {
        field.onChange(next);
        field.onBlur();
    };

    const handleAdd = () => {
        const existingIds = rules.map(rule => rule.id);
        const rule = RoutingRuleDraft.create(assignment.stepTeamIds, existingIds);
        const next = RoutingRuleList.add(rules, rule);
        commit(next);
    };

    const handleMove = (index: number, direction: "up" | "down") => {
        let to = index + 1;
        if (direction === "up") {
            to = index - 1;
        }
        const next = RoutingRuleList.move(rules, index, to);
        if (next === rules || readOnly) {
            moveRequestRef.current = null;
            return;
        }
        moveRequestRef.current = { ruleId: rules[index].id, direction };
        commit(next);
    };

    const handleDelete = (ruleId: string) => {
        drawer.clearRuleError(ruleId);
        const next = RoutingRuleList.remove(rules, ruleId);
        commit(next);
    };

    const handleChange = (ruleId: string, patch: RulePatch) => {
        const next = RoutingRuleList.update(rules, ruleId, patch);
        commit(next);
    };

    const handleRemoveFolder = (ruleId: string) => {
        const next = rules.map(rule =>
            rule.id === ruleId ? RoutingRuleDraft.clearFolder(rule) : rule
        );
        commit(next);
    };

    return (
        <div
            ref={rootRef}
            role={"group"}
            aria-labelledby={TITLE_ID}
            className={"flex w-full flex-col gap-md"}
        >
            <Separator decorative={false} />
            <div role={"status"} aria-live={"polite"} className={"sr-only"}>
                {announcement}
            </div>
            <div className={"flex items-start justify-between gap-md"}>
                <div className={"flex flex-col"}>
                    <Heading level={6} id={TITLE_ID} className={"text-neutral-primary"}>
                        {ASSIGNMENT_FORM_MESSAGES.rulesLabel}
                    </Heading>
                    <FormComponentDescription text={ASSIGNMENT_FORM_MESSAGES.rulesHint} />
                </div>
                <Button
                    variant={"secondary"}
                    size={"sm"}
                    text={ASSIGNMENT_FORM_MESSAGES.addRule}
                    icon={<AddIcon />}
                    disabled={readOnly}
                    onClick={handleAdd}
                />
            </div>
            {rules.length === 0 && (
                <RulesEmptyNote
                    strategy={assignment.strategy}
                    disabled={readOnly}
                    onAdd={handleAdd}
                />
            )}
            {rules.map((rule, index) => (
                <RuleCard
                    key={rule.id}
                    rule={rule}
                    index={index}
                    total={rules.length}
                    readOnly={readOnly}
                    issues={ruleIssues.filter(issue => issue.ruleId === rule.id)}
                    errors={ruleErrors.filter(error => error.ruleId === rule.id)}
                    onChange={patch => handleChange(rule.id, patch)}
                    onRemoveFolder={() => handleRemoveFolder(rule.id)}
                    onMoveUp={() => handleMove(index, "up")}
                    onMoveDown={() => handleMove(index, "down")}
                    onDelete={() => handleDelete(rule.id)}
                />
            ))}
        </div>
    );
});
