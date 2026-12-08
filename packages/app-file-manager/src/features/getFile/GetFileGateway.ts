import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { FileFieldsProvider } from "../shared/abstractions.js";
import { GetFileGateway as GatewayAbstraction } from "./abstractions.js";
import { type GetFileGatewayParams } from "./abstractions.js";

class GetFileGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private sdk: WebinySdk.Interface,
        private fileFieldsProvider: FileFieldsProvider.Interface
    ) {}

    async execute(params: GetFileGatewayParams): GatewayAbstraction.Return {
        const fields = await this.fileFieldsProvider.execute();
        const result = await this.sdk.fileManager.getFile({
            id: params.id,
            fields
        });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value ?? null;
    }
}

export const GetFileGateway = GatewayAbstraction.createImplementation({
    implementation: GetFileGatewayImpl,
    dependencies: [WebinySdk, FileFieldsProvider]
});
