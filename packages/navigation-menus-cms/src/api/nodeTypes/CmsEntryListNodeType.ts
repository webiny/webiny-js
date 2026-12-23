import { ListTitleRequirement } from "@webiny/navigation-menus/shared/ListTitleRequirement.js";
import { ListQueryErrorKey } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import { UrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationGeneratedNode } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationNodeDataIssue } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationNodeExpansion } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationNodeLanguageMapping } from "@webiny/navigation-menus/api/contracts/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { forEachWithConcurrency } from "@webiny/utils";
import stringify from "fast-json-stable-stringify";
import type { EntryListQuery } from "~/api/domain/EntryListQuery.js";
import { EntryListQuerySchema } from "~/api/domain/EntryListQuerySchema.js";
import { EntryListQueryChecker } from "~/api/domain/EntryListQueryChecker.js";
import { CmsListFields } from "~/api/domain/CmsListFields.js";
import { CmsEntryTitle } from "~/api/domain/CmsEntryTitle.js";
import { CmsUrlTemplateValues } from "~/api/domain/CmsUrlTemplateValues.js";
import { CmsUrlTemplateSchema } from "~/api/domain/CmsUrlTemplateSchema.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";
import { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";
import { CmsUrlTemplatePicker } from "~/api/domain/CmsUrlTemplatePicker.js";
import { CmsModelFingerprint } from "~/api/domain/CmsModelFingerprint.js";
import { GetNavigationModelUseCase } from "~/api/features/GetNavigationModel/abstractions/index.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions/index.js";
import { ListPublishedCmsEntriesUseCase } from "~/api/features/ListPublishedCmsEntries/abstractions/index.js";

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
    public readonly dataSchema = EntryListQuerySchema.schema;
    public readonly overridableSettings = [
        { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
    ];

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly listPublishedCmsEntries: ListPublishedCmsEntriesUseCase.Interface,
        private readonly getNavigationModel: GetNavigationModelUseCase.Interface
    ) {}

    public titleRequired(node: NavigationNodeType.Node): boolean {
        return ListTitleRequirement.for(node);
    }

    public allowsChildren(): boolean {
        return false;
    }

    public watchIds(node: NavigationNodeType.Node): string[] {
        // The builder does not validate before calling node types: corrupt data watches nothing.
        const parsed = EntryListQuerySchema.schema.safeParse(node.data);
        if (!parsed.success) {
            return [];
        }
        return [CmsWatchIds.modelDef(parsed.data.modelId), CmsWatchIds.model(parsed.data.modelId)];
    }

    public async describe(input: Record<string, unknown>): Promise<Record<string, unknown>> {
        const { modelId } = input;
        if (typeof modelId !== "string" || modelId === "") {
            const missingModelId = String(modelId ?? "");
            throw new CmsNavigationModelNotFoundError(missingModelId);
        }

        // Runs with the caller identity: a model the caller cannot read has no fields.
        const result = await this.getNavigationModel.execute(modelId);
        if (result.isFail()) {
            throw result.error;
        }

        const fields = CmsListFields.from(result.value).toList();
        return { fields, maxLimit: EntryListQuerySchema.MAX_LIMIT };
    }

    public async resolve(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeType.Resolution[]> {
        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelIdsList = modelsResult.value.map(model => model.modelId);
        const modelIds = new Set(modelIdsList);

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
        return CmsModelFingerprint.from(modelsResult.value, modelIds).toRecord();
    }

    public async expand(
        nodes: NavigationNodeType.Node[],
        context: NavigationNodeType.Context
    ): Promise<NavigationNodeExpansion[]> {
        const modelsResult = await this.listNavigationModels.execute();
        if (modelsResult.isFail()) {
            throw modelsResult.error;
        }
        const modelsByIdEntries = modelsResult.value.map((model): [string, CmsModel] => [
            model.modelId,
            model
        ]);
        const modelsById = new Map(modelsByIdEntries);

        const expansions = new Map<string, NavigationNodeExpansion>();
        const readable: ReadableListNode[] = [];

        for (const node of nodes) {
            const rawModelId = node.data.modelId;
            const model = typeof rawModelId === "string" ? modelsById.get(rawModelId) : undefined;
            if (!model) {
                expansions.set(node.id, { nodeId: node.id, nodes: [] });
                continue;
            }

            const parsed = EntryListQuerySchema.schema.safeParse(node.data);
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
            const issues = EntryListQueryChecker.check(model, parsed.data);
            if (issues.length > 0) {
                expansions.set(node.id, { nodeId: node.id, nodes: [], error: issues[0].error });
                continue;
            }
            readable.push({ node, model, query: parsed.data });
        }

        await forEachWithConcurrency(readable, CONCURRENCY, async ({ node, model, query }) => {
            const readKey = stringify({
                modelId: model.modelId,
                where: query.where,
                sort: query.sort,
                limit: query.limit
            });
            // Language copies hold the same query: only the entries are shared, never changed.
            const list = await context.once(`cmsEntryList:${readKey}`, async () => {
                const result = await this.listPublishedCmsEntries.execute({
                    model,
                    where: query.where,
                    sort: query.sort,
                    limit: query.limit
                });
                if (result.isFail()) {
                    throw result.error;
                }
                return result.value;
            });

            const template = CmsUrlTemplatePicker.pick(
                context.settings(node.id),
                "entry",
                model.modelId
            );
            let safeTemplate: string | undefined;
            // Defence in depth: a stored template that fails the save-time schema gives no URL.
            if (template && CmsUrlTemplateSchema.schema.safeParse(template).success) {
                safeTemplate = template;
            }

            const generated: NavigationGeneratedNode[] = list.entries.map(entry => {
                const generatedNode: NavigationGeneratedNode = {
                    key: entry.entryId,
                    type: "cmsEntry",
                    title: CmsEntryTitle.from(model, entry).toString(),
                    watchIds: []
                };
                if (safeTemplate) {
                    const values = CmsUrlTemplateValues.forEntry(model, entry, context.language);
                    const rendered = UrlTemplate.render(safeTemplate, values);
                    if (rendered.url) {
                        generatedNode.url = rendered.url;
                    }
                }
                return generatedNode;
            });
            expansions.set(node.id, {
                nodeId: node.id,
                nodes: generated,
                totalCount: list.totalCount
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
        const modelsByIdEntries = modelsResult.value.map((model): [string, CmsModel] => [
            model.modelId,
            model
        ]);
        const modelsById = new Map(modelsByIdEntries);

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
            const parsed = EntryListQuerySchema.schema.safeParse(node.data);
            if (!parsed.success) {
                continue;
            }

            const queryIssues = EntryListQueryChecker.check(model, parsed.data);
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
}

export const CmsEntryListNodeType = NavigationNodeType.createImplementation({
    implementation: CmsEntryListNodeTypeImpl,
    dependencies: [
        ListNavigationModelsUseCase,
        ListPublishedCmsEntriesUseCase,
        GetNavigationModelUseCase
    ]
});
