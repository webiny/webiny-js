import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GroupNotFoundError } from "~/domain/contentModelGroup/errors.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/ListPresenter.js";
import { AssistantPageContext as AssistantPageContextImpl } from "@webiny/app-admin/features/assistantPageContext/AssistantPageContext.js";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import { StringFormatter } from "@webiny/app-admin/features/stringFormatter/abstractions.js";
import type { ModelGroupDto } from "~/features/modelGroup/listModelGroups/abstractions.js";
import { ListModelGroupsUseCase } from "~/features/modelGroup/listModelGroups/abstractions.js";
import { GetModelGroupUseCase } from "~/features/modelGroup/getModelGroup/abstractions.js";
import { CreateModelGroupUseCase } from "~/features/modelGroup/createModelGroup/abstractions.js";
import { UpdateModelGroupUseCase } from "~/features/modelGroup/updateModelGroup/abstractions.js";
import { DeleteModelGroupUseCase } from "~/features/modelGroup/deleteModelGroup/abstractions.js";
import { ModelGroupsCache } from "~/features/modelGroup/abstractions.js";
import { ModelGroupPresenter as Abstraction } from "./abstractions.js";
import { ModelGroupPresenter } from "./ModelGroupPresenter.js";

const GROUPS = [
    { id: "group-1", name: "Blog", slug: "blog", description: "", icon: "fas/star", plugin: false }
] as unknown as ModelGroupDto[];

describe("ModelGroupPresenter", () => {
    let presenter: Abstraction.Interface;
    let getGroup: Mock;
    let createGroup: Mock;
    let deleteGroup: Mock;
    let formData: Record<string, unknown> | null;

    beforeEach(() => {
        const container = new Container();
        const cache = new ListCache<ModelGroupDto>();

        container.registerInstance(ModelGroupsCache, cache);
        container.registerInstance(ListModelGroupsUseCase, {
            execute: vi.fn(async () => {
                cache.setItems(GROUPS);
                return Result.ok(GROUPS);
            })
        } as unknown as ListModelGroupsUseCase.Interface);
        getGroup = vi.fn(async () => Result.ok(GROUPS[0]));
        createGroup = vi.fn();
        deleteGroup = vi.fn();
        formData = null;
        container.registerInstance(GetModelGroupUseCase, {
            execute: getGroup
        } as unknown as GetModelGroupUseCase.Interface);
        container.registerInstance(FormModelFactory, {
            create: () => ({ vm: {}, setData: vi.fn(), submit: vi.fn(async () => formData) })
        } as unknown as FormModelFactory.Interface);
        container.registerInstance(StringFormatter, {} as StringFormatter.Interface);
        container.registerInstance(CreateModelGroupUseCase, {
            execute: createGroup
        } as unknown as CreateModelGroupUseCase.Interface);
        container.registerInstance(
            UpdateModelGroupUseCase,
            {} as UpdateModelGroupUseCase.Interface
        );
        container.registerInstance(DeleteModelGroupUseCase, {
            execute: deleteGroup
        } as unknown as DeleteModelGroupUseCase.Interface);
        container.register(AssistantPageContextImpl).inSingletonScope();
        container.register(ListPresenter);
        container.register(ModelGroupPresenter).inSingletonScope();

        presenter = container.resolve(Abstraction);
    });

    it("drops a group lookup that finishes after the user started a new group", async () => {
        let resolve: (
            result: GetModelGroupUseCase.Return extends Promise<infer R> ? R : never
        ) => void = () => {};
        getGroup.mockImplementationOnce(
            () =>
                new Promise(done => {
                    resolve = done;
                })
        );

        presenter.init();
        const select = presenter.selectGroup("group-1");
        presenter.createNew();
        resolve(Result.ok(GROUPS[0]));
        await select;

        expect(presenter.vm.selectedGroup).toBeNull();
        expect(presenter.vm.showForm).toBe(true);
        expect(presenter.vm.loading).toBe(false);
    });

    it("drops a group lookup that finishes after the page was left", async () => {
        let resolve: (
            result: GetModelGroupUseCase.Return extends Promise<infer R> ? R : never
        ) => void = () => {};
        getGroup.mockImplementationOnce(
            () =>
                new Promise(done => {
                    resolve = done;
                })
        );

        presenter.init();
        const select = presenter.selectGroup("group-1");
        presenter.dispose();
        resolve(Result.ok(GROUPS[0]));
        await select;

        expect(presenter.vm.selectedGroup).toBeNull();
        expect(presenter.vm.showForm).toBe(false);
        expect(presenter.vm.loading).toBe(false);
    });

    it("rejects with the error when the group can't be loaded, and stops loading", async () => {
        getGroup.mockResolvedValueOnce(Result.fail(new GroupNotFoundError("group-1")));

        presenter.init();
        const error = await presenter.selectGroup("group-1").catch(ex => ex);

        expect(error.is("Cms/ModelGroup/NotFound")).toBe(true);
        expect(presenter.vm.selectedGroup).toBeNull();
        expect(presenter.vm.loading).toBe(false);
    });

    it("resolves null and stops saving when the API rejects the new group", async () => {
        formData = { name: "Blog", slug: "blog", icon: "fas/star", description: "" };
        createGroup.mockResolvedValueOnce(
            Result.fail(
                new GatewayError({
                    code: "Cms/ModelGroup/SlugTaken",
                    message: 'Group with the slug "blog" already exists.'
                })
            )
        );

        presenter.init();
        presenter.createNew();

        expect(await presenter.save()).toBeNull();
        expect(presenter.vm.saving).toBe(false);
        expect(presenter.vm.selectedGroup).toBeNull();
    });

    it("selects the created group", async () => {
        formData = { name: "News", slug: "news", icon: "fas/star", description: "" };
        const created = { ...GROUPS[0], id: "group-2", name: "News", slug: "news" };
        createGroup.mockResolvedValueOnce(Result.ok(created));

        presenter.init();
        presenter.createNew();

        expect(await presenter.save()).toEqual(created);
        expect(presenter.vm.selectedGroup).toEqual(created);
        expect(presenter.vm.saving).toBe(false);
    });

    it("rejects with the API's error when a group can't be deleted, and keeps it open", async () => {
        deleteGroup.mockResolvedValueOnce(
            Result.fail(
                new GatewayError({
                    code: "Cms/ModelGroup/HasModels",
                    message: "Cannot delete this group because there are models that belong to it."
                })
            )
        );

        presenter.init();
        await presenter.selectGroup("group-1");
        const error = await presenter.deleteGroup("group-1").catch(ex => ex);

        expect(error.is("Cms/ModelGroup/HasModels")).toBe(true);
        expect(error.message).toBe(
            "Cannot delete this group because there are models that belong to it."
        );
        expect(presenter.vm.selectedGroup?.id).toBe("group-1");
    });
});
