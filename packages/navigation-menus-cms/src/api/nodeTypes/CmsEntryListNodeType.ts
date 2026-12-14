import { ListQueryErrorKey } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import { renderUrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import { type NavigationGeneratedNode } from "@webiny/navigation-menus/api/contracts/index.js";
import { type NavigationNodeDataIssue } from "@webiny/navigation-menus/api/contracts/index.js";
import { type NavigationNodeExpansion } from "@webiny/navigation-menus/api/contracts/index.js";
import { type NavigationNodeLanguageMapping } from "@webiny/navigation-menus/api/contracts/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { forEachWithConcurrency } from "@webiny/utils";
import type { EntryListQuery } from "~/api/domain/EntryListQuery.js";
import { CMS_ENTRY_LIST_MAX_LIMIT } from "~/api/domain/entryListQuerySchema.js";
import { entryListQuerySchema } from "~/api/domain/entryListQuerySchema.js";
import { checkEntryListQuery } from "~/api/domain/checkEntryListQuery.js";
import { cmsListFields } from "~/api/domain/cmsListFields.js";
import { cmsEntryTitle } from "~/api/domain/cmsEntryTitle.js";
import { cmsEntryUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { CMS_MODEL_NOT_FOUND } from "~/api/domain/cmsErrorCodes.js";
import { cmsModelDefWatchId } from "~/api/domain/cmsWatchIds.js";
import { cmsModelWatchId } from "~/api/domain/cmsWatchIds.js";
import { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { pickCmsUrlTemplate } from "~/api/domain/pickCmsUrlTemplate.js";
import { cmsModelFingerprint } from "~/api/domain/cmsModelFingerprint.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions.js";
import { ListPublishedCmsEntriesUseCase } from "~/api/features/ListPublishedCmsEntries/abstractions.js";

const CONCURRENCY = 5;

interface ReadableListNode {
    node: NavigationNodeType.Node;
    model: CmsModel;
    query: EntryListQuery;
}

class CmsEntryListNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "cmsEntryList";
    public readonly label = "CMS entry list";
    public readonly group = "CMS";
    public readonly languageAware = false;
    public readonly expands = true;
    public readonly dataSchema = entryListQuerySchema;
    public readonly overridableSettings = [
        { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
    ];

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly listPublishedCmsEntries: ListPublishedCmsEntriesUseCase.Interface,
        private readonly getModel: GetModelUseCase.Interface
    ) {}

    public titleRequired(node: NavigationNodeType.Node): boolean {
        return node.expandPlacement !== "inline";
    }

    public allowsChildren(): boolean {
        return false;
    }

    public watchIds(node: NavigationNodeType.Node): string[] {
        // The builder does not validate before calling node types: corrupt data watches nothing.
        const parsed = entryListQuerySchema.safeParse(node.data);
        if (!parsed.success) {
            return [];
        }
        return [cmsModelDefWatchId(parsed.data.modelId), cmsModelWatchId(parsed.data.modelId)];
    }

    public async describe(input: Record<string, unknown>): Promise<Record<string, unknown>> {
        const { modelId } = input;
        if (typeof modelId !== "string" || modelId === "") {
            throw new CmsNavigationModelNotFoundError(String(modelId ?? ""));
        }

        // Runs with the caller identity: a model the caller cannot read has no fields.
        const result = await this.getModel.execute(modelId);
        if (result.isFail()) {
            if (result.error.code === CMS_MODEL_NOT_FOUND) {
                throw new CmsNavigationModelNotFoundError(modelId);
            }
            throw result.error;
        }
        if (!isNavigationModel(result.value)) {
            throw new CmsNavigationModelNotFoundError(modelId);
        }

        return { fields: cmsListFields(result.value), maxLimit: CMS_ENTRY_LIST_MAX_LIMIT };
    }

    public async resolve(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeType.Resolution[]> {
        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelIds = new Set(modelsResult.value.map(model => model.modelId));

        /*
         * Raw `modelId` on purpose: a node whose query no longer parses stays live, so that
         * `expand` can report the stored-data error.
         */
        return nodes.map(node => {
            const modelId = node.data.modelId;
            return { nodeId: node.id, live: typeof modelId === "string" && modelIds.has(modelId) };
        });
    }

    public async fingerprint(nodes: NavigationNodeType.Node[]): Promise<Record<string, string>> {
        // Raw `modelId`, as `resolve`: a query that no longer parses still depends on its model.
        const modelIds: string[] = [];
        for (const node of nodes) {
            const modelId = node.data.modelId;
            if (typeof modelId === "string") {
                modelIds.push(modelId);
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

    public async expand(
        nodes: NavigationNodeType.Node[],
        context: NavigationNodeType.Context
    ): Promise<NavigationNodeExpansion[]> {
        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelsById = new Map(modelsResult.value.map(model => [model.modelId, model]));

        const expansions = new Map<string, NavigationNodeExpansion>();
        const readable: ReadableListNode[] = [];

        for (const node of nodes) {
            const rawModelId = node.data.modelId;
            const model = typeof rawModelId === "string" ? modelsById.get(rawModelId) : undefined;
            if (!model) {
                expansions.set(node.id, { nodeId: node.id, nodes: [] });
                continue;
            }

            const parsed = entryListQuerySchema.safeParse(node.data);
            if (!parsed.success) {
                const errorKey = ListQueryErrorKey.from(parsed.error.issues[0]?.path[0]);
                expansions.set(node.id, {
                    nodeId: node.id,
                    nodes: [],
                    error: {
                        code: "operatorNotAllowed",
                        field: errorKey.field,
                        area: errorKey.area,
                        message:
                            parsed.error.issues[0]?.message ?? "The entry list query is invalid."
                    }
                });
                continue;
            }

            // Task writes skip `validate`: the stored query is checked again before any read.
            const issues = checkEntryListQuery(model, parsed.data);
            if (issues.length > 0) {
                expansions.set(node.id, { nodeId: node.id, nodes: [], error: issues[0].error });
                continue;
            }
            readable.push({ node, model, query: parsed.data });
        }

        await forEachWithConcurrency(readable, CONCURRENCY, async ({ node, model, query }) => {
            const result = await this.listPublishedCmsEntries.execute({
                model,
                where: query.where,
                sort: query.sort,
                limit: query.limit
            });
            if (result.isFail()) {
                throw result.error;
            }

            const template = pickCmsUrlTemplate(context.settings(node.id), "entry", model.modelId);
            let safeTemplate: string | undefined;
            // Defence in depth: a stored template that fails the save-time schema gives no URL.
            if (template && cmsUrlTemplateSchema.safeParse(template).success) {
                safeTemplate = template;
            }

            const generated: NavigationGeneratedNode[] = result.value.entries.map(entry => {
                const generatedNode: NavigationGeneratedNode = {
                    key: entry.entryId,
                    type: "cmsEntry",
                    title: cmsEntryTitle(model, entry),
                    watchIds: []
                };
                if (safeTemplate) {
                    const values = cmsEntryUrlTemplateValues(model, entry, context.language);
                    const rendered = renderUrlTemplate(safeTemplate, values);
                    if (rendered.url) {
                        generatedNode.url = rendered.url;
                    }
                }
                return generatedNode;
            });
            expansions.set(node.id, {
                nodeId: node.id,
                nodes: generated,
                totalCount: result.value.totalCount
            });
        });

        return nodes.map(node => expansions.get(node.id) ?? { nodeId: node.id, nodes: [] });
    }

    public async mapToLanguage(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeLanguageMapping[]> {
        return nodes.map(node => ({ nodeId: node.id, data: node.data }));
    }

    public async validate(nodes: NavigationNodeType.Node[]): Promise<NavigationNodeDataIssue[]> {
        // No caller-identity checks: only the model eligibility and the query are verified.
        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelsById = new Map(modelsResult.value.map(model => [model.modelId, model]));

        const issues: NavigationNodeDataIssue[] = [];
        for (const node of nodes) {
            const { modelId } = node.data;
            const model = typeof modelId === "string" ? modelsById.get(modelId) : undefined;
            if (!model) {
                issues.push({
                    nodeId: node.id,
                    path: "data.modelId",
                    message: "This model cannot be used."
                });
                continue;
            }
            const parsed = entryListQuerySchema.safeParse(node.data);
            if (!parsed.success) {
                continue;
            }

            const queryIssues = checkEntryListQuery(model, parsed.data);
            for (const issue of queryIssues) {
                issues.push({
                    nodeId: node.id,
                    path: `data.${issue.path}`,
                    message: issue.error.message
                });
            }
        }

        return issues;
    }

    public convertFrom(node: NavigationNodeType.Node): Record<string, unknown> | null {
        const modelId = node.data.modelId;
        if (node.type !== "cmsModel" || typeof modelId !== "string") {
            return null;
        }
        return { modelId };
    }
}

export const CmsEntryListNodeType = NavigationNodeType.createImplementation({
    implementation: CmsEntryListNodeTypeImpl,
    dependencies: [ListNavigationModelsUseCase, ListPublishedCmsEntriesUseCase, GetModelUseCase]
});
