import type { ZodType } from "zod";
import { Result } from "@webiny/feature/api";
import { StepType } from "~/api/features/stepTypes/StepType/index.js";
import type { WorkflowValidationError } from "~/api/domain/workflow/errors.js";
import type { WorkflowStep } from "~/api/domain/workflow/types.js";

export interface TestStepTypeOptions {
    type: string;
    title?: string;
    configSchema?: ZodType | null;
    availability?: StepType.Availability;
    describeAvailability?: () => Promise<StepType.Availability>;
    validate?: (params: StepType.ValidateParams) => Result<WorkflowStep, WorkflowValidationError>;
    checkConfig?: (
        params: StepType.ValidateParams
    ) => Promise<Result<void, WorkflowValidationError>>;
}

export const createTestStepType = (options: TestStepTypeOptions) => {
    const validateCalls: StepType.ValidateParams[] = [];
    const checkConfigCalls: StepType.ValidateParams[] = [];
    const check = options.checkConfig;
    let checkConfig: StepType.CheckConfig | undefined;
    if (check) {
        checkConfig = async (params: StepType.ValidateParams) => {
            checkConfigCalls.push(params);
            return check(params);
        };
    }

    class TestStepTypeImpl implements StepType.Interface {
        public readonly type = options.type;
        public readonly title = options.title ?? options.type;
        public readonly configSchema = options.configSchema ?? null;

        public async describeAvailability(): Promise<StepType.Availability> {
            if (options.describeAvailability) {
                return options.describeAvailability();
            }
            return options.availability ?? { available: true, unavailableReason: null };
        }

        public validate(params: StepType.ValidateParams) {
            validateCalls.push(params);
            return options.validate ? options.validate(params) : Result.ok(params.step);
        }

        public readonly checkConfig = checkConfig;

        public async reach() {
            return Result.ok();
        }
    }

    return {
        validateCalls,
        checkConfigCalls,
        implementation: StepType.createImplementation({
            implementation: TestStepTypeImpl,
            dependencies: []
        })
    };
};
