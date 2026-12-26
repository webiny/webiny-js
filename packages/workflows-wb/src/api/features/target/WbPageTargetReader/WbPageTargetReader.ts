import { GetRevisionByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionById/index.js";
import { GetEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntriesByIds/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { EntryToPageMapper } from "@webiny/api-website-builder/domain/page/EntryToPageMapper.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WbPageTargetReader as Abstraction } from "./abstractions.js";

const ENTRY_NOT_FOUND = "Cms/Entry/NotFound";

class WbPageTargetReaderImpl implements Abstraction.Interface {
    public constructor(
        private pageModelProvider: PageModelProvider.Interface,
        private getRevisionById: GetRevisionByIdUseCase.Interface,
        private getEntriesByIds: GetEntriesByIdsUseCase.Interface
    ) {}

    public async read(params: Abstraction.Params): Promise<Abstraction.Target | null> {
        if (params.model !== WB_PAGE_NAMESPACE) {
            return null;
        }

        const model = await this.pageModelProvider.get();
        const entry = await this.getRevisionById.execute(model, params.targetRevisionId);
        if (entry.isFail()) {
            if (entry.error.code === ENTRY_NOT_FOUND) {
                return null;
            }
            throw entry.error;
        }

        return { model, page: EntryToPageMapper.toPage(entry.value) };
    }

    public async readMany(params: Abstraction.ManyParams): Promise<Abstraction.Target[]> {
        if (params.model !== WB_PAGE_NAMESPACE || params.targetRevisionIds.length === 0) {
            return [];
        }

        const model = await this.pageModelProvider.get();
        const revisionIds = [...new Set(params.targetRevisionIds)];
        const entries = await this.getEntriesByIds.execute(model, revisionIds);
        if (entries.isFail()) {
            throw entries.error;
        }

        return entries.value.map(entry => ({ model, page: EntryToPageMapper.toPage(entry) }));
    }
}

export const WbPageTargetReader = Abstraction.createImplementation({
    implementation: WbPageTargetReaderImpl,
    dependencies: [PageModelProvider, GetRevisionByIdUseCase, GetEntriesByIdsUseCase]
});
