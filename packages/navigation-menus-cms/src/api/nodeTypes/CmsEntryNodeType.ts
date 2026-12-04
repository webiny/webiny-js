import {
    NavigationNodeType,
    renderUrlTemplate,
    type NavigationNodeDataIssue,
    type NavigationNodeLanguageMapping
} from "@webiny/api-core/features/navigationMenus/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { GetLatestEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { forEachWithConcurrency } from "@webiny/utils";
import { CMS_ENTRY_NOT_AUTHORIZED, CMS_MODEL_NOT_AUTHORIZED } from "~/api/domain/cmsErrorCodes.js";
import { cmsEntryWatchId, cmsModelDefWatchId } from "~/api/domain/cmsWatchIds.js";
import { cmsEntryNodeDataSchema } from "~/api/domain/CmsEntryNodeData.js";
import type { CmsEntryNodeData } from "~/api/domain/CmsEntryNodeData.js";
import { cmsEntryTitle } from "~/api/domain/cmsEntryTitle.js";
import { cmsEntryUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { cmsModelFingerprint } from "~/api/domain/cmsModelFingerprint.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { pickCmsUrlTemplate } from "~/api/domain/pickCmsUrlTemplate.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions.js";
import type { CmsEntriesByIdsRequest } from "~/api/features/ListPublishedCmsEntriesByIds/abstractions.js";
import { ListPublishedCmsEntriesByIdsUseCase } from "~/api/features/ListPublishedCmsEntriesByIds/abstractions.js";

const CONCURRENCY = 5;

interface ParsedNode {
    node: NavigationNodeType.Node;
    data?: CmsEntryNodeData;
}

interface ValidatedEntryNode {
    nodeId: string;
    entryId: string;
}

class CmsEntryNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "cmsEntry";
    public readonly label = "CMS entry";
    public readonly group = "Headless CMS";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = cmsEntryNodeDataSchema;
    public readonly overridableSettings = [
        { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
    ];

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly listPublishedEntries: ListPublishedCmsEntriesByIdsUseCase.Interface,
        private readonly listModels: ListModelsUseCase.Interface,
        private readonly getLatestEntries: GetLatestEntriesByIdsUseCase.Interface
    ) {}

    public titleRequired(): boolean {
        return false;
    }

    public allowsChildren(): boolean {
        return true;
    }

    public watchIds(node: NavigationNodeType.Node): string[] {
        // The builder does not validate before calling node types: corrupt data watches nothing.
        const parsed = cmsEntryNodeDataSchema.safeParse(node.data);
        if (!parsed.success) {
            return [];
        }
        return [cmsEntryWatchId(parsed.data.entryId), cmsModelDefWatchId(parsed.data.modelId)];
    }

    public async resolve(
        nodes: NavigationNodeType.Node[],
        context: NavigationNodeType.Context
    ): Promise<NavigationNodeType.Resolution[]> {
        const parsed: ParsedNode[] = nodes.map(node => {
            const result = cmsEntryNodeDataSchema.safeParse(node.data);
            return { node, data: result.success ? result.data : undefined };
        });
        if (!parsed.some(item => item.data)) {
            return nodes.map(node => ({ nodeId: node.id, live: false }));
        }

        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelsById = new Map(modelsResult.value.map(model => [model.modelId, model]));

        const idsByModel = new Map<string, Set<string>>();
        for (const { data } of parsed) {
            if (!data || !modelsById.has(data.modelId)) {
                continue;
            }
            const ids = idsByModel.get(data.modelId) ?? new Set<string>();
            ids.add(data.entryId);
            idsByModel.set(data.modelId, ids);
        }
        const requests: CmsEntriesByIdsRequest[] = [];
        for (const [modelId, ids] of idsByModel) {
            const model = modelsById.get(modelId);
            if (model) {
                requests.push({ model, entryIds: [...ids] });
            }
        }

        const entriesResult = await this.listPublishedEntries.execute(requests);
        if (entriesResult.isFail()) {
            throw entriesResult.error;
        }
        const entries = new Map(
            entriesResult.value.map(entry => [`${entry.modelId}#${entry.entryId}`, entry])
        );

        return parsed.map(({ node, data }) => {
            const model = data ? modelsById.get(data.modelId) : undefined;
            const entry = data ? entries.get(`${data.modelId}#${data.entryId}`) : undefined;
            if (!data || !model || !entry) {
                return { nodeId: node.id, live: false };
            }

            const title = cmsEntryTitle(model, entry);
            const template = pickCmsUrlTemplate(context.settings(node.id), "entry", data.modelId);
            // Defence in depth: a stored template that fails the save-time schema gives no URL.
            if (!template || !cmsUrlTemplateSchema.safeParse(template).success) {
                return { nodeId: node.id, title, live: true };
            }
            const rendered = renderUrlTemplate(
                template,
                cmsEntryUrlTemplateValues(model, entry, context.language)
            );
            if (!rendered.url) {
                return { nodeId: node.id, title, live: true };
            }
            return { nodeId: node.id, title, url: rendered.url, live: true };
        });
    }

    public async fingerprint(nodes: NavigationNodeType.Node[]): Promise<Record<string, string>> {
        const modelIds: string[] = [];
        for (const node of nodes) {
            const parsed = cmsEntryNodeDataSchema.safeParse(node.data);
            if (parsed.success) {
                modelIds.push(parsed.data.modelId);
            }
        }
        if (modelIds.length === 0) {
            return {};
        }
        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        return cmsModelFingerprint(modelsResult.value, modelIds);
    }

    public async mapToLanguage(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeLanguageMapping[]> {
        return nodes.map(node => ({ nodeId: node.id, data: node.data }));
    }

    public async validate(nodes: NavigationNodeType.Node[]): Promise<NavigationNodeDataIssue[]> {
        // Runs with the caller identity: a model or entry the caller cannot read cannot be used.
        const modelsResult = await this.listModels.execute({ includePrivate: false });
        let models: CmsModel[] = [];
        if (modelsResult.isFail()) {
            if (modelsResult.error.code !== CMS_MODEL_NOT_AUTHORIZED) {
                throw modelsResult.error;
            }
        } else {
            models = modelsResult.value.filter(isNavigationModel);
        }
        const modelsById = new Map(models.map(model => [model.modelId, model]));

        const issues: NavigationNodeDataIssue[] = [];
        const entriesByModel = new Map<string, ValidatedEntryNode[]>();
        for (const node of nodes) {
            const { modelId } = node.data;
            if (typeof modelId !== "string" || !modelsById.has(modelId)) {
                issues.push({
                    nodeId: node.id,
                    path: "data.modelId",
                    message: "This model cannot be used."
                });
                continue;
            }
            // Schema failures are reported by the validator; unparsed data never reaches storage.
            const parsed = cmsEntryNodeDataSchema.safeParse(node.data);
            if (!parsed.success) {
                continue;
            }
            const modelNodes = entriesByModel.get(modelId) ?? [];
            modelNodes.push({ nodeId: node.id, entryId: parsed.data.entryId });
            entriesByModel.set(modelId, modelNodes);
        }

        // Any revision state counts: an unpublished entry drops out of the published menu by itself.
        await forEachWithConcurrency(
            [...entriesByModel],
            CONCURRENCY,
            async ([modelId, modelNodes]) => {
                const model = modelsById.get(modelId);
                if (!model) {
                    return;
                }
                const entryIds = [...new Set(modelNodes.map(item => item.entryId))];
                const entriesResult = await this.getLatestEntries.execute(model, entryIds);
                let readable = new Set<string>();
                if (entriesResult.isFail()) {
                    if (entriesResult.error.code !== CMS_ENTRY_NOT_AUTHORIZED) {
                        throw entriesResult.error;
                    }
                } else {
                    readable = new Set(
                        entriesResult.value
                            .filter(entry => entry.modelId === modelId)
                            .map(entry => entry.entryId)
                    );
                }
                for (const item of modelNodes) {
                    if (!readable.has(item.entryId)) {
                        issues.push({
                            nodeId: item.nodeId,
                            path: "data.entryId",
                            message: "This entry cannot be used."
                        });
                    }
                }
            }
        );

        // Keep the issues in node order, whatever order the reads finished in.
        const order = new Map(nodes.map((node, index) => [node.id, index]));
        return issues.sort((a, b) => (order.get(a.nodeId) ?? 0) - (order.get(b.nodeId) ?? 0));
    }
}

export const CmsEntryNodeType = NavigationNodeType.createImplementation({
    implementation: CmsEntryNodeTypeImpl,
    dependencies: [
        ListNavigationModelsUseCase,
        ListPublishedCmsEntriesByIdsUseCase,
        ListModelsUseCase,
        GetLatestEntriesByIdsUseCase
    ]
});
