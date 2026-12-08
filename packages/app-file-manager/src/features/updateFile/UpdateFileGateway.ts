import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { UpdateFileGateway as GatewayAbstraction } from "./abstractions.js";
import { type UpdateFileGatewayParams } from "./abstractions.js";

class UpdateFileGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private sdk: WebinySdk.Interface) {}

    async execute(params: UpdateFileGatewayParams): GatewayAbstraction.Return {
        const result = await this.sdk.fileManager.updateFile({
            id: params.id,
            data: params.data,
            fields: params.fields
        });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const UpdateFileGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateFileGatewayImpl,
    dependencies: [WebinySdk]
});
