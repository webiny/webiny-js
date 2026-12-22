import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { ButtonGroup } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as ArrowDownwardIcon } from "@webiny/icons/arrow_downward.svg";
import { ReactComponent as ArrowUpwardIcon } from "@webiny/icons/arrow_upward.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import { RoutingRuleDraft } from "~/admin/editor/model/rules/RoutingRuleDraft.js";
import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { RulePatch } from "~/admin/editor/model/rules/RulePatch.js";
import { ASSIGNMENT_FORM_MESSAGES } from "../../assignmentFormMessages.js";
import type { RuleErrorVm } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { ReferenceOptionsPresenterFeature } from "~/admin/editor/presentation/referenceOptions/feature.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import { RuleIssues } from "../../../stepDrawer/RuleIssues.js";
import { RuleFields } from "./RuleFields.js";
import { RuleSummary } from "./RuleSummary.js";
import { RuleWarnings } from "./RuleWarnings.js";

export interface RuleCardProps {
    rule: RuleValue;
    index: number;
    total: number;
    readOnly: boolean;
    issues: RuleIssue[];
    errors: RuleErrorVm[];
    onChange(patch: RulePatch): void;
    onRemoveFolder(): void;
    onMoveUp(): void;
    onMoveDown(): void;
    onDelete(): void;
}

export const RuleCard = createReactiveComponent(function RuleCard(props: RuleCardProps) {
    const { presenter: referenceOptions } = useFeature(ReferenceOptionsPresenterFeature);
    const { presenter: drawer } = useFeature(StepDrawerPresenterFeature);
    const { rule, index, total, readOnly } = props;
    const messages = RuleIssues.of(props.issues, props.errors).fieldMessages();
    const summary = RoutingRuleDraft.from(rule).describe(
        referenceOptions.vm.references,
        drawer.vm.assignment.stepTeamIds
    );
    const title = ASSIGNMENT_FORM_MESSAGES.ruleTitle(index + 1);
    const warnings = messages.warnings;

    const actions = (
        <ButtonGroup label={"Rule actions"} variant={"ghost"} kind={"icon"} size={"sm"}>
            <IconButton
                aria-label={ASSIGNMENT_FORM_MESSAGES.moveRuleUp}
                variant={"ghost"}
                size={"sm"}
                icon={<ArrowUpwardIcon />}
                disabled={readOnly || index === 0}
                onClick={props.onMoveUp}
            />
            <IconButton
                aria-label={ASSIGNMENT_FORM_MESSAGES.moveRuleDown}
                variant={"ghost"}
                size={"sm"}
                icon={<ArrowDownwardIcon />}
                disabled={readOnly || index === total - 1}
                onClick={props.onMoveDown}
            />
            <IconButton
                aria-label={ASSIGNMENT_FORM_MESSAGES.deleteRule}
                variant={"ghost"}
                size={"sm"}
                icon={<DeleteIcon />}
                disabled={readOnly}
                onClick={props.onDelete}
            />
        </ButtonGroup>
    );

    return (
        <section aria-label={title} data-rule-id={rule.id} className={"w-full"}>
            <Separator decorative={false} />
            <div className={"flex flex-col gap-md pt-sm pb-md"}>
                <div className={"flex items-center justify-between gap-md"}>
                    <Text
                        as={"div"}
                        size={"sm"}
                        className={"font-semibold uppercase text-neutral-primary"}
                    >
                        {title}
                    </Text>
                    {actions}
                </div>
                <RuleSummary text={summary} />
                <RuleFields
                    rule={rule}
                    messages={messages}
                    readOnly={readOnly}
                    onChange={props.onChange}
                    onRemoveFolder={props.onRemoveFolder}
                />
                <RuleWarnings index={index} warnings={warnings} />
            </div>
        </section>
    );
});
