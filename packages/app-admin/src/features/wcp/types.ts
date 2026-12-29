import type { WcpEnvironmentDto } from "@webiny/wcp";
import type { ProjectPackageFeatures } from "@webiny/wcp/types.js";

export type ProjectStatusFeatureDto = ProjectPackageFeatures["status"];

export interface WcpProjectDto {
    package: {
        features: {
            status?: ProjectStatusFeatureDto;
        };
    } | null;
    environment: WcpEnvironmentDto | null;
}

export interface GetWcpProjectResponse {
    wcp: {
        getProject: {
            data: WcpProjectDto | null;
            error: {
                message: string;
                code: string;
                data: any;
            } | null;
        };
    };
}

export interface AaclPermission {
    name: "aacl";
    legacy: boolean;
    teams: boolean;
}
