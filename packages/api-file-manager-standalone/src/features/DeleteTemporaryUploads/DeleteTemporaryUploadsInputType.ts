import { InputType } from "@webiny/api-kernel-core";
import { DeleteTemporaryUploadsInputHandler } from "./DeleteTemporaryUploadsInputHandler.js";

export const DELETE_TEMPORARY_UPLOADS_EVENT_IDENTIFIER = "WebinyDeleteTemporaryUploads";

/**
 * Asks for old temporary uploads to be deleted. The standalone server dispatches it on a timer; AWS
 * gets the same from an EventBridge rule (`WebinyDeleteTemporaryUploads`).
 */
export interface IDeleteTemporaryUploadsEvent {
    [DELETE_TEMPORARY_UPLOADS_EVENT_IDENTIFIER]: true;
}

class DeleteTemporaryUploadsInputTypeImpl implements InputType.Interface<IDeleteTemporaryUploadsEvent> {
    matches(input: any): input is IDeleteTemporaryUploadsEvent {
        return input?.[DELETE_TEMPORARY_UPLOADS_EVENT_IDENTIFIER] === true;
    }

    getHandlerAbstraction() {
        return DeleteTemporaryUploadsInputHandler;
    }
}

export const DeleteTemporaryUploadsInputType = InputType.createImplementation({
    implementation: DeleteTemporaryUploadsInputTypeImpl,
    dependencies: []
});
