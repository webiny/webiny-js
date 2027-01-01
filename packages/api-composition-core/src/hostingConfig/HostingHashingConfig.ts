import { HashingConfig } from "@webiny/api-core/features/hashing/index.js";
import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { HostingConfig } from "./abstractions.js";

/**
 * Every hash is peppered. The pepper comes from env (`WEBINY_HASHING_PEPPER`), the cost from the
 * build.
 */
class HostingHashingConfigImpl implements HashingConfig.Interface {
    readonly pepper: string;
    readonly costN: number | null;

    constructor(config: HostingConfig.Interface, buildParams: BuildParams.Interface) {
        this.pepper = config.hashing.pepper;
        const costN = buildParams.get<number | string>("HashingCost");
        this.costN = costN ? Number(costN) : null;
    }
}

export const HostingHashingConfig = HashingConfig.createImplementation({
    implementation: HostingHashingConfigImpl,
    dependencies: [HostingConfig, BuildParams]
});
