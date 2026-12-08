import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { DeleteFileGateway as GatewayAbstraction } from "./abstractions.js";
import { type DeleteFileGatewayParams } from "./abstractions.js";

class DeleteFileGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private sdk: WebinySdk.Interface) {}

    async execute(params: DeleteFileGatewayParams): GatewayAbstraction.Return {
        const result = await this.sdk.fileManager.deleteFile({
            id: params.id
        });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const DeleteFileGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteFileGatewayImpl,
    dependencies: [WebinySdk]
});
