import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { IssuerUnknownError } from "@webiny/oauth/api/index.js";
import type { ProtectedResourceMetadata } from "~/api/domain/McpResource.js";

export interface IGetProtectedResourceMetadataParams {
    // The path asked for, as the API sees it: the well-known path with the resource's path after it.
    path: string;
    headers: Record<string, string>;
}

/**
 * The MCP endpoint's protected resource metadata (RFC 9728): which authorization server signs its
 * users in. A client finds it from the 401's `WWW-Authenticate` header. `null` when the path isn't
 * the metadata of a resource this API serves.
 */
export interface IGetProtectedResourceMetadataUseCase {
    execute(
        params: IGetProtectedResourceMetadataParams
    ): Promise<Result<ProtectedResourceMetadata | null, IssuerUnknownError>>;
}

export const GetProtectedResourceMetadataUseCase =
    createAbstraction<IGetProtectedResourceMetadataUseCase>(
        "Mcp/GetProtectedResourceMetadataUseCase"
    );

export namespace GetProtectedResourceMetadataUseCase {
    export type Interface = IGetProtectedResourceMetadataUseCase;
    export type Params = IGetProtectedResourceMetadataParams;
    export type Metadata = ProtectedResourceMetadata;
}
