import {
    type IHydratedProjectConfig,
    type IProjectConfigModel
} from "~/abstractions/models/index.js";
import { type ExtensionInstanceModel } from "~/defineExtension/models/index.js";
import { type z } from "zod";
import { type ExtensionComponent } from "~/defineExtension/index.js";
import { ProjectError } from "~/ProjectError.js";

export interface ProjectConfigModelOptions {
    /**
     * Types the config rendered but had no definition for, so hydrating dropped their entries.
     * Asking for one of them throws: the answer would be an empty list that hides the entry.
     */
    undefinedTypes?: Iterable<string>;
}

export class ProjectConfigModel implements IProjectConfigModel {
    public readonly config: IHydratedProjectConfig;
    private readonly undefinedTypes: ReadonlySet<string>;

    private constructor(config: IHydratedProjectConfig, options: ProjectConfigModelOptions) {
        this.config = config;
        this.undefinedTypes = new Set(options.undefinedTypes);
    }

    static create(config: IHydratedProjectConfig, options: ProjectConfigModelOptions = {}) {
        return new ProjectConfigModel(config, options);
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

        /*
         * The config has entries of this type, but nothing registered its definition, so they were
         * dropped while hydrating. Returning an empty list would let the caller carry on as if the
         * extension were not in the config at all. A type the config never rendered is fine: it
         * gets an empty list whether or not its definition is loaded.
         */
        if (this.undefinedTypes.has(extensionType)) {
            throw ProjectError.from(
                `The project config has an extension of type "%s", but no definition is registered for it, so it can't be read. The package that provides it must register its definition, for example by rendering <ExtensionDefinitions src=".../definitions.js" /> with a file that exports it.`,
                extensionType
            );
        }

        return (this.config[extensionType] || []) as unknown as Array<
            ExtensionInstanceModel<TParamsSchema>
        >;
    }
}
