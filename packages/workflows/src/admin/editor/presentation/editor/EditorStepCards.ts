import { StepColourRules } from "~/admin/editor/domain/StepColourRules.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { StepDetailRow } from "~/admin/editor/model/StepDetailRow.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { StepCardVm } from "./abstractions.js";
import { WorkflowSaveFailure } from "./WorkflowSaveFailure.js";
import type { ShownCardError } from "./ShownCardError.js";

export interface StepCardParams {
    step: EditorStep;
    // Zero based; the card shows `index + 1`.
    index: number;
    // How many steps the workflow has, to tell the last card from the others.
    count: number;
    typeLabel: string;
    summary: string;
    details: StepDetailRow[];
    warnings: StepWarningLine[];
    errors: StepFieldError[];
    // The step's rule ids in order, to number a rule error (R303).
    ruleIds: string[];
    readOnly: boolean;
}

export class EditorStepCards {
    public static build(params: StepCardParams): StepCardVm {
        const step = params.step;
        const firstError = params.errors.length > 0 ? params.errors[0] : null;
        let error: string | null = null;
        let rulePrefix: string | null = null;
        if (firstError !== null) {
            error = firstError.message;
            const position = params.ruleIds.indexOf(firstError.ruleId ?? "");
            if (firstError.ruleId !== null && position !== -1) {
                rulePrefix = `Rule ${position + 1}: `;
                error = `${rulePrefix}${firstError.message}`;
            }
        }
        let stripPosition = -1;
        if (rulePrefix !== null && firstError !== null) {
            stripPosition = params.ruleIds.indexOf(firstError.ruleId ?? "");
        }
        let shown: ShownCardError | null = null;
        if (error !== null) {
            shown = { text: error, rulePrefix };
        }

        const warnings = WorkflowSaveFailure.omitShown(params.warnings, shown);
        let errorIndex = warnings.length;
        if (stripPosition !== -1) {
            const found = warnings.findIndex(line => {
                if (line.ruleId === undefined) {
                    return true;
                }
                return params.ruleIds.indexOf(line.ruleId) >= stripPosition;
            });
            if (found !== -1) {
                errorIndex = found;
            }
        }

        let description: string | null = null;
        if (step.description !== null && step.description.trim() !== "") {
            description = step.description;
        }

        return {
            id: step.id,
            number: params.index + 1,
            title: step.title.trim() === "" ? "Untitled step" : step.title,
            color: step.color === "" ? StepColourRules.FALLBACK : step.color,
            typeLabel: params.typeLabel,
            type: step.type,
            summary: params.summary,
            details: params.details,
            description: description,
            readOnly: params.readOnly,
            warnings,
            error,
            errorIndex,
            canMoveUp: params.index > 0,
            canMoveDown: params.index < params.count - 1
        };
    }
}
