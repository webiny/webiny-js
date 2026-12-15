import { z } from "zod";
import type { FormModelFactory } from "@webiny/app-admin";
import { ASSIGNMENT_FORM_MESSAGES } from "./assignmentFormMessages.js";
import { CommonStepForm } from "./CommonStepForm.js";
import { PEOPLE_TAB } from "./peopleTabs.js";
import { PEOPLE_TABS_ID } from "./peopleTabs.js";
import { STEP_FORM_MESSAGES } from "./stepFormMessages.js";
import { STEP_FORM_RENDERER } from "./stepFormRendererNames.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { StepAssignment } from "~/admin/editor/model/assignment/StepAssignment.js";
import { ReviewConfig } from "~/admin/editor/model/ReviewConfig.js";
import type { PeopleFormValues } from "./StepFormData.js";
import { toJS } from "mobx";
import type { AssignmentValue } from "~/admin/editor/model/assignment/AssignmentValue.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";

export interface PeopleStepFormParams {
    readOnly: boolean;
}

export class PeopleStepForm {
    private static readonly rulesSchema = z.array(z.record(z.string(), z.unknown()));

    private static readonly EDITABLE: PeopleStepFormParams = { readOnly: false };

    public static build(
        params: PeopleStepFormParams = PeopleStepForm.EDITABLE
    ): FormModelFactory.Config {
        const { readOnly } = params;

        return {
            fields: registry => {
                const common = CommonStepForm.build({
                    registry,
                    descriptionPlaceholder: STEP_FORM_MESSAGES.peopleDescriptionPlaceholder,
                    readOnly
                });

                const teams = registry
                    .text()
                    .list()
                    .label("Reviewing teams")
                    .description(STEP_FORM_MESSAGES.teamsHint)
                    .required(STEP_FORM_MESSAGES.teamsRequired)
                    .renderer(STEP_FORM_RENDERER.teams)
                    .afterChange(CommonStepForm.validateAfterChange("teams"))
                    .disabled(readOnly);

                return {
                    title: common.title,
                    color: common.color,
                    description: common.description,
                    teams,
                    notifications: common.notifications,
                    assignment: PeopleStepForm.buildAssignmentField(registry, readOnly)
                };
            },
            layout: layout => {
                if (readOnly) {
                    return [
                        layout.row("title"),
                        layout.row("color"),
                        layout.row("description"),
                        layout.row("teams"),
                        layout.row("notifications")
                    ];
                }

                const tabs = layout
                    .tabs(PEOPLE_TABS_ID)
                    .renderer(STEP_FORM_RENDERER.stepTabs)
                    .tab(PEOPLE_TAB.general, tab => {
                        tab.label(ASSIGNMENT_FORM_MESSAGES.tabGeneral).layout(general => [
                            general.row("title"),
                            general.row("color"),
                            general.row("description"),
                            general.row("teams"),
                            general.row("notifications")
                        ]);
                    })
                    .tab(PEOPLE_TAB.assignment, tab => {
                        tab.label(ASSIGNMENT_FORM_MESSAGES.tabAssignment).layout(assignment => [
                            assignment.row("assignment")
                        ]);
                    })
                    .tab(PEOPLE_TAB.testRouting, tab => {
                        tab.label(ASSIGNMENT_FORM_MESSAGES.tabTestRouting).layout(testRouting => [
                            testRouting.element(STEP_FORM_RENDERER.testRouting)
                        ]);
                    });

                return [tabs];
            }
        };
    }

    public static toFormData(step: EditorStep): PeopleFormValues {
        const { teams, assignment } = ReviewConfig.read(step.config);
        const common = CommonStepForm.toFormData(step);
        const stored = StepAssignment.read(assignment);

        return {
            ...common,
            teams,
            assignment: {
                strategy: stored.strategy,
                allowManualPick: stored.allowManualPick,
                rules: stored.rules
            }
        };
    }

    public static toPatch(step: EditorStep, values: PeopleFormValues): EditorStepPatch {
        const { assignment } = ReviewConfig.read(step.config);
        const stored = StepAssignment.read(assignment);
        const common = CommonStepForm.toPatch(step, values);

        const rules: RuleValue[] = toJS(values.assignment.rules);
        const edited: AssignmentValue = {
            ...stored,
            strategy: values.assignment.strategy,
            allowManualPick: values.assignment.allowManualPick,
            rules
        };
        const config = StepAssignment.toConfig(edited);

        return { ...common, config: { teams: values.teams ?? [], assignment: config } };
    }

    private static buildAssignmentField(
        registry: FormModelFactory.FieldBuilderRegistry,
        readOnly: boolean
    ): FormModelFactory.FieldBuilder {
        return registry
            .object()
            .label(ASSIGNMENT_FORM_MESSAGES.tabAssignment)
            .renderer("objectAccordionSingle", { container: false })
            .fields(nested => {
                const afterStrategyChange =
                    CommonStepForm.validateAfterChange("assignment.strategy");
                const afterAllowManualPickChange = CommonStepForm.validateAfterChange(
                    "assignment.allowManualPick"
                );
                const afterRulesChange = CommonStepForm.validateAfterChange("assignment.rules");

                const strategy = nested
                    .text()
                    .label(ASSIGNMENT_FORM_MESSAGES.strategyLabel)
                    .renderer(STEP_FORM_RENDERER.assignmentStrategy)
                    .afterChange(afterStrategyChange)
                    .disabled(readOnly);

                const allowManualPick = nested
                    .boolean()
                    .label(ASSIGNMENT_FORM_MESSAGES.allowManualPickLabel)
                    .note(ASSIGNMENT_FORM_MESSAGES.allowManualPickHint)
                    .renderer(STEP_FORM_RENDERER.requesterPick)
                    .afterChange(afterAllowManualPickChange)
                    .disabled(readOnly);

                const rules = nested
                    .permissions()
                    .label(ASSIGNMENT_FORM_MESSAGES.rulesLabel)
                    .schema(PeopleStepForm.rulesSchema)
                    .renderer(STEP_FORM_RENDERER.routingRules)
                    .afterChange(afterRulesChange)
                    .disabled(readOnly);

                return { strategy, allowManualPick, rules };
            });
    }
}
