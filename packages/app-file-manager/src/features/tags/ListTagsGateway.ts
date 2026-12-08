import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import type { FmTagsListWhereInput } from "@webiny/sdk";
import { ListTagsGateway as GatewayAbstraction } from "./abstractions.js";
import { type ListTagsGatewayParams } from "./abstractions.js";

class ListTagsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private sdk: WebinySdk.Interface) {}

    async execute(params: ListTagsGatewayParams): GatewayAbstraction.Return {
        const result = await this.sdk.fileManager.listTags({
            where: params.where as FmTagsListWhereInput | undefined
        });

        if (result.isFail()) {
            throw GatewayError.fromSdkError(result.error);
        }

        return result.value;
    }
}

export const ListTagsGateway = GatewayAbstraction.createImplementation({
    implementation: ListTagsGatewayImpl,
    dependencies: [WebinySdk]
});
