import {
    NavigationNodeType,
    renderUrlTemplate,
    type NavigationNodeDataIssue,
    type NavigationNodeLanguageMapping
} from "@webiny/api-core/features/navigationMenus/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { ModelNotAuthorizedError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { EntryNotAuthorizedError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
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

interface ParsedNode {
    node: NavigationNodeType.Node;
    data?: CmsEntryNodeData;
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
        private readonly getPublishedEntries: GetPublishedEntriesByIdsUseCase.Interface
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
        return [`cms:entry:${parsed.data.entryId}`, `cms:modelDef:${parsed.data.modelId}`];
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
            if (!(modelsResult.error instanceof ModelNotAuthorizedError)) {
                throw modelsResult.error;
            }
        } else {
            models = modelsResult.value.filter(isNavigationModel);
        }
        const modelsById = new Map(models.map(model => [model.modelId, model]));

        const issues: NavigationNodeDataIssue[] = [];
        const nodesByModel = new Map<string, NavigationNodeType.Node[]>();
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
            nodesByModel.set(modelId, [...(nodesByModel.get(modelId) ?? []), node]);
        }

        for (const [modelId, modelNodes] of nodesByModel) {
            const model = modelsById.get(modelId);
            if (!model) {
                continue;
            }
            const entryIds = [...new Set(modelNodes.map(node => String(node.data.entryId)))];
            const entriesResult = await this.getPublishedEntries.execute(model, entryIds);
            let readable = new Set<string>();
            if (entriesResult.isFail()) {
                const { error } = entriesResult;
                if (
                    !(error instanceof EntryNotAuthorizedError) &&
                    !(error instanceof ModelNotAuthorizedError)
                ) {
                    throw error;
                }
            } else {
                readable = new Set(
                    entriesResult.value
                        .filter(entry => entry.modelId === modelId)
                        .map(entry => entry.entryId)
                );
            }
            for (const node of modelNodes) {
                if (!readable.has(String(node.data.entryId))) {
                    issues.push({
                        nodeId: node.id,
                        path: "data.entryId",
                        message: "This entry cannot be used."
                    });
                }
            }
        }

        return issues;
    }
}

export const CmsEntryNodeType = NavigationNodeType.createImplementation({
    implementation: CmsEntryNodeTypeImpl,
    dependencies: [
        ListNavigationModelsUseCase,
        ListPublishedCmsEntriesByIdsUseCase,
        ListModelsUseCase,
        GetPublishedEntriesByIdsUseCase
    ]
});
