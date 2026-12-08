import { ListFlpsUseCase } from "../abstractions.js";
import { CodeFlpMerger } from "~/features/flp/shared/index.js";
import { CodeFlpsProvider } from "~/features/flp/shared/index.js";
import type { FolderLevelPermission } from "~/flp/flp.types.js";

class ListFlpsWithCodeFlpsImpl implements ListFlpsUseCase.Interface {
    constructor(
        private codeFlpsProvider: CodeFlpsProvider.Interface,
        private decoratee: ListFlpsUseCase.Interface
    ) {}

    async execute(params: ListFlpsUseCase.Params): Promise<FolderLevelPermission[]> {
        const flps = await this.decoratee.execute(params);

        return Promise.all(
            flps.map(async flp => {
                const codePermissions = await this.codeFlpsProvider.getPermissions({
                    type: flp.type,
                    path: flp.path
                });

                return CodeFlpMerger.merge(flp, codePermissions);
            })
        );
    }
}

export const ListFlpsWithCodeFlps = ListFlpsUseCase.createDecorator({
    decorator: ListFlpsWithCodeFlpsImpl,
    dependencies: [CodeFlpsProvider]
});
