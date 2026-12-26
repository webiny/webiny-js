import { ReviewStepConfigReader } from "./ReviewStepConfigReader.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { Workflow } from "./types.js";
import type { WorkflowStep } from "./types.js";

export class WorkflowReaderView {
    private constructor(private readonly workflow: Workflow) {}

    public static from(workflow: Workflow): WorkflowReaderView {
        return new WorkflowReaderView(workflow);
    }

    public toWorkflow(): Workflow {
        const steps = this.workflow.steps.map(step => {
            return { ...step, config: WorkflowReaderView.stepConfig(step) };
        });
        return { ...this.workflow, steps };
    }

    private static stepConfig(step: WorkflowStep): unknown {
        if (step.type !== REVIEW_STEP_TYPE) {
            return null;
        }
        const config = ReviewStepConfigReader.parse(step.config);
        if (!config) {
            return null;
        }
        return {
            teams: config.teams,
            assignment: {
                strategy: config.assignment.strategy,
                allowManualPick: config.assignment.allowManualPick,
                rules: []
            }
        };
    }
}
