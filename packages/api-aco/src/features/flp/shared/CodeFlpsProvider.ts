import { type CodeFlp } from "./abstractions.js";
import { CodeFlpsProvider as CodeFlpsProviderAbstraction } from "./abstractions.js";
import { FlpFactory } from "./abstractions.js";
import { type GetCodePermissionsParams } from "./abstractions.js";
import { CodeFlpPath } from "./CodeFlpPath.js";
import { CodeFlpTarget } from "./CodeFlpTarget.js";
import type { FolderPermission } from "~/flp/flp.types.js";

class CodeFlpsProviderImpl implements CodeFlpsProviderAbstraction.Interface {
    private cache: CodeFlp[] | undefined;

    constructor(private flpFactories: FlpFactory.Interface[]) {}

    async getPermissions({ type, path }: GetCodePermissionsParams): Promise<FolderPermission[]> {
        const codeFlps = await this.getCodeFlps();

        return codeFlps
            .filter(flp => flp.type === type && CodeFlpPath.matches(flp.path, path))
            .flatMap<FolderPermission>(flp => {
                return flp.permissions.map(permission => CodeFlpTarget.resolve(permission));
            });
    }

    public listFlps(): Promise<CodeFlp[]> {
        return this.getCodeFlps();
    }

    /** All code-defined FLPs, collected from every registered `FlpFactory`. */
    private async getCodeFlps(): Promise<CodeFlp[]> {
        if (this.cache === undefined) {
            const results = await Promise.all(this.flpFactories.map(factory => factory.execute()));
            this.cache = results.flat();
        }

        return this.cache;
    }
}

export const CodeFlpsProvider = CodeFlpsProviderAbstraction.createImplementation({
    implementation: CodeFlpsProviderImpl,
    dependencies: [[FlpFactory, { multiple: true }]]
});
