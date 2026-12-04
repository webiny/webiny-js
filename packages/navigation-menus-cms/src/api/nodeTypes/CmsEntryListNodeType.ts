import {
    NavigationNodeType,
    renderUrlTemplate,
    type NavigationGeneratedNode,
    type NavigationNodeDataIssue,
    type NavigationNodeExpansion,
    type NavigationNodeLanguageMapping
} from "@webiny/api-core/features/navigationMenus/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import {
    ModelNotAuthorizedError,
    ModelNotFoundError
} from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { EntryNotAuthorizedError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import type { CmsEntryListSort } from "@webiny/api-headless-cms/types/index.js";
import { forEachWithConcurrency } from "@webiny/utils";
import type { EntryListQuery } from "~/api/domain/EntryListQuery.js";
import {
    CMS_ENTRY_LIST_MAX_LIMIT,
    entryListQuerySchema
} from "~/api/domain/entryListQuerySchema.js";
import { checkEntryListQuery } from "~/api/domain/checkEntryListQuery.js";
import { cmsListFields } from "~/api/domain/cmsListFields.js";
import { cmsEntryTitle } from "~/api/domain/cmsEntryTitle.js";
import { cmsEntryUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { mapEntryListWhere } from "~/api/domain/mapEntryListWhere.js";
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

const getErrorField = (key: PropertyKey | undefined): "where" | "sort" | "limit" => {
    return key === "sort" || key === "limit" ? key : "where";
};

class CmsEntryListNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "cmsEntryList";
    public readonly label = "CMS entry list";
    public readonly group = "Headless CMS";
    public readonly languageAware = false;
    public readonly expands = true;
    public readonly dataSchema = entryListQuerySchema;
    public readonly overridableSettings = [
        { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
    ];

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly listPublishedCmsEntries: ListPublishedCmsEntriesUseCase.Interface,
        private readonly listModels: ListModelsUseCase.Interface,
        private readonly getModel: GetModelUseCase.Interface,
        private readonly listPublishedEntries: ListPublishedEntriesUseCase.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly sortMapper: CmsSortMapper.Interface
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
        return [`cms:modelDef:${parsed.data.modelId}`, `cms:model:${parsed.data.modelId}`];
    }

    public async describe(input: Record<string, unknown>): Promise<Record<string, unknown>> {
        const { modelId } = input;
        if (typeof modelId !== "string" || modelId === "") {
            throw new CmsNavigationModelNotFoundError(String(modelId ?? ""));
        }

        // Runs with the caller identity: a model the caller cannot read has no fields.
        const result = await this.getModel.execute(modelId);
        if (result.isFail()) {
            if (result.error instanceof ModelNotFoundError) {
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

        // Raw `modelId` on purpose: a node whose query no longer parses stays live, so that
        // `expand` can report the stored-data error.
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
                expansions.set(node.id, {
                    nodeId: node.id,
                    nodes: [],
                    error: {
                        code: "operatorNotAllowed",
                        field: getErrorField(parsed.error.issues[0]?.path[0]),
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
            // Defence in depth: a stored template that fails the save-time schema gives no URL.
            const safeTemplate =
                template && cmsUrlTemplateSchema.safeParse(template).success ? template : undefined;

            const generated: NavigationGeneratedNode[] = result.value.map(entry => {
                const rendered = safeTemplate
                    ? renderUrlTemplate(
                          safeTemplate,
                          cmsEntryUrlTemplateValues(model, entry, context.language)
                      )
                    : undefined;
                return {
                    key: entry.entryId,
                    type: "cmsEntry",
                    title: cmsEntryTitle(model, entry),
                    ...(rendered?.url ? { url: rendered.url } : {}),
                    watchIds: []
                };
            });
            expansions.set(node.id, { nodeId: node.id, nodes: generated });
        });

        return nodes.map(node => expansions.get(node.id) ?? { nodeId: node.id, nodes: [] });
    }

    public async mapToLanguage(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeLanguageMapping[]> {
        return nodes.map(node => ({ nodeId: node.id, data: node.data }));
    }

    public async validate(nodes: NavigationNodeType.Node[]): Promise<NavigationNodeDataIssue[]> {
        // Runs with the caller identity: a model the caller cannot read cannot be used.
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
        const readable: ReadableListNode[] = [];
        for (const node of nodes) {
            const { modelId } = node.data;
            const model = typeof modelId === "string" ? modelsById.get(modelId) : undefined;
            const parsed = entryListQuerySchema.safeParse(node.data);
            if (!model || !parsed.success) {
                if (!model) {
                    issues.push({
                        nodeId: node.id,
                        path: "data.modelId",
                        message: "This model cannot be used."
                    });
                }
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
            if (queryIssues.length === 0) {
                readable.push({ node, model, query: parsed.data });
            }
        }

        // The caller must be able to read every entry the list would publish.
        const unreadable = new Set<string>();
        await forEachWithConcurrency(readable, CONCURRENCY, async ({ node, model, query }) => {
            const where = this.whereMapper.map({
                fields: model.fields,
                input: mapEntryListWhere(query.where ?? {})
            });
            const sort = this.sortMapper.map({
                fields: model.fields,
                input: query.sort as CmsEntryListSort
            });

            const [callerResult, systemResult] = await Promise.all([
                this.listPublishedEntries.execute(model, { where, sort, limit: query.limit }),
                this.listPublishedCmsEntries.execute({
                    model,
                    where: query.where,
                    sort: query.sort,
                    limit: query.limit
                })
            ]);
            if (systemResult.isFail()) {
                throw systemResult.error;
            }
            if (callerResult.isFail()) {
                if (!(callerResult.error instanceof EntryNotAuthorizedError)) {
                    throw callerResult.error;
                }
                unreadable.add(node.id);
                return;
            }

            const callerIds = new Set(callerResult.value.entries.map(entry => entry.entryId));
            if (systemResult.value.some(entry => !callerIds.has(entry.entryId))) {
                unreadable.add(node.id);
            }
        });

        for (const { node } of readable) {
            if (unreadable.has(node.id)) {
                issues.push({
                    nodeId: node.id,
                    path: "data.modelId",
                    message: "This list includes entries you cannot read."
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
    dependencies: [
        ListNavigationModelsUseCase,
        ListPublishedCmsEntriesUseCase,
        ListModelsUseCase,
        GetModelUseCase,
        ListPublishedEntriesUseCase,
        CmsWhereMapper,
        CmsSortMapper
    ]
});
