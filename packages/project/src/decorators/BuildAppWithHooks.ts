import { AdminAfterBuild } from "~/abstractions/index.js";
import { AdminBeforeBuild } from "~/abstractions/index.js";
import { AfterBuild } from "~/abstractions/index.js";
import { ApiAfterBuild } from "~/abstractions/index.js";
import { ApiBeforeBuild } from "~/abstractions/index.js";
import { BeforeBuild } from "~/abstractions/index.js";
import { BuildApp } from "~/abstractions/index.js";
import { CoreAfterBuild } from "~/abstractions/index.js";
import { CoreBeforeBuild } from "~/abstractions/index.js";

export class BuildAppWithHooks implements BuildApp.Interface {
    constructor(
        private beforeBuild: BeforeBuild.Interface,
        private afterBuild: AfterBuild.Interface,
        private adminBeforeBuild: AdminBeforeBuild.Interface,
        private adminAfterBuild: AdminAfterBuild.Interface,
        private apiBeforeBuild: ApiBeforeBuild.Interface,
        private apiAfterBuild: ApiAfterBuild.Interface,
        private coreBeforeBuild: CoreBeforeBuild.Interface,
        private coreAfterBuild: CoreAfterBuild.Interface,
        private decoratee: BuildApp.Interface
    ) {}

    async execute(params: BuildApp.Params) {
        await this.beforeBuild.execute(params);

        switch (params.app) {
            case "core":
                await this.coreBeforeBuild.execute(params);
                break;
            case "api":
                await this.apiBeforeBuild.execute(params);
                break;
            case "admin":
                await this.adminBeforeBuild.execute(params);
                break;
        }

        const packagesBuilder = await this.decoratee.execute(params);

        packagesBuilder.onAfterBuild(async () => {
            switch (params.app) {
                case "core":
                    await this.coreAfterBuild.execute(params);
                    break;
                case "api":
                    await this.apiAfterBuild.execute(params);
                    break;
                case "admin":
                    await this.adminAfterBuild.execute(params);
                    break;
            }

            await this.afterBuild.execute(params);
        });

        return packagesBuilder;
    }
}

export const buildAppWithHooks = BuildApp.createDecorator({
    decorator: BuildAppWithHooks,
    dependencies: [
        BeforeBuild,
        AfterBuild,
        AdminBeforeBuild,
        AdminAfterBuild,
        ApiBeforeBuild,
        ApiAfterBuild,
        CoreBeforeBuild,
        CoreAfterBuild
    ]
});
