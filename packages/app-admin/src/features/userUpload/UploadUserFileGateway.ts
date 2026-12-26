import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "~/features/webinySdk/abstractions.js";
import { UploadUserFileGateway as GatewayAbstraction } from "./abstractions.js";

class UploadUserFileGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private sdk: WebinySdk.Interface) {}

    async execute(params: GatewayAbstraction.Params): GatewayAbstraction.Return {
        const result = await this.sdk.fileManager.uploadUserFile({
            purpose: params.purpose,
            file: params.file,
            name: params.file.name,
            type: params.file.type,
            onProgress: params.onProgress,
            signal: params.signal
        });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const UploadUserFileGateway = GatewayAbstraction.createImplementation({
    implementation: UploadUserFileGatewayImpl,
    dependencies: [WebinySdk]
});
