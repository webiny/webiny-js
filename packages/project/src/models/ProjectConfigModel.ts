import { type IHydratedProjectConfig } from "~/abstractions/models/index.js";
import { type IProjectConfigModel } from "~/abstractions/models/index.js";
import { type ExtensionInstanceModel } from "~/defineExtension/models/index.js";
import { type z } from "zod";
import { type ExtensionComponent } from "~/defineExtension/index.js";

export class ProjectConfigModel implements IProjectConfigModel {
    public readonly config: IHydratedProjectConfig;

    private constructor(config: IHydratedProjectConfig) {
        this.config = config;
    }

    static create(config: IHydratedProjectConfig) {
        return new ProjectConfigModel(config);
    }

    extensionsByType<TParamsSchema extends z.ZodTypeAny>(
        type: string | ExtensionComponent<TParamsSchema>
    ): Array<ExtensionInstanceModel<TParamsSchema>> {
        let extensionType: string;

        if (typeof type === "string") {
            extensionType = type;
        } else {
            // ExtensionComponent has .def property
            extensionType = type.def.type;
        }

        return (this.config[extensionType] || []) as unknown as Array<
            ExtensionInstanceModel<TParamsSchema>
        >;
    }
}
