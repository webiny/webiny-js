import { InputType } from "@webiny/api-kernel-core";
import { WorkerHttpInput } from "./WorkerHttpInput.js";
import { WorkerHttpInputHandler } from "./abstractions.js";

class WorkerHttpInputTypeImpl implements InputType.Interface<WorkerHttpInput> {
    matches(input: unknown): input is WorkerHttpInput {
        return input instanceof WorkerHttpInput;
    }

    getHandlerAbstraction() {
        return WorkerHttpInputHandler;
    }
}

export const WorkerHttpInputType = InputType.createImplementation({
    implementation: WorkerHttpInputTypeImpl,
    dependencies: []
});
