import { z } from "zod";
import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { computed } from "mobx";
import { StringFormatter } from "~/features/stringFormatter/abstractions.js";
import { ListPresenter } from "~/presentation/listPresenter/abstractions.js";
import { FormModelFactory } from "~/features/formModel/abstractions.js";
import type { IFormModel } from "~/features/formModel/abstractions.js";
import type { Role } from "~/features/accessManagement/types.js";
import { ListRolesUseCase } from "~/features/accessManagement/roles/listRoles/abstractions.js";
import { RolesListCache } from "~/features/accessManagement/roles/listRoles/abstractions.js";
import { GetRoleUseCase } from "~/features/accessManagement/roles/getRole/abstractions.js";
import { CreateRoleUseCase } from "~/features/accessManagement/roles/createRole/abstractions.js";
import { UpdateRoleUseCase } from "~/features/accessManagement/roles/updateRole/abstractions.js";
import { DeleteRoleUseCase } from "~/features/accessManagement/roles/deleteRole/abstractions.js";
import { RolesPresenter as Abstraction } from "./abstractions.js";
import { type IRolesPresenter } from "./abstractions.js";
import { type IRolesPresenterViewModel } from "./abstractions.js";
import { RolesDataSource } from "./RolesDataSource.js";

class RolesPresenterImpl implements IRolesPresenter {
    private _selectedRole: Role | null = null;
    private _loading = false;
    private _saving = false;
    private _showForm = false;
    private _form: IFormModel;
    /** Bumped by every select, createNew and deselect, so a lookup that resolves after any of them stops there. */
    private _selectRun = 0;

    constructor(
        private _listPresenter: ListPresenter.Interface<Role>,
        private formModelFactory: FormModelFactory.Interface,
        private listRolesUseCase: ListRolesUseCase.Interface,
        private getRoleUseCase: GetRoleUseCase.Interface,
        private createRoleUseCase: CreateRoleUseCase.Interface,
        private updateRoleUseCase: UpdateRoleUseCase.Interface,
        private deleteRoleUseCase: DeleteRoleUseCase.Interface,
        private cache: RolesListCache.Interface,
        private stringFormatter: StringFormatter.Interface
    ) {
        this._form = this.buildForm(false, false);
        makeAutoObservable<
            RolesPresenterImpl,
            | "formModelFactory"
            | "listRolesUseCase"
            | "getRoleUseCase"
            | "createRoleUseCase"
            | "updateRoleUseCase"
            | "deleteRoleUseCase"
            | "cache"
            | "stringFormatter"
            | "_selectRun"
        >(this, {
            formModelFactory: false,
            listRolesUseCase: false,
            getRoleUseCase: false,
            createRoleUseCase: false,
            updateRoleUseCase: false,
            deleteRoleUseCase: false,
            cache: false,
            stringFormatter: false,
            _selectRun: false,
            vm: computed
        });
    }

    get vm(): IRolesPresenterViewModel {
        const role = this._selectedRole;
        const isSystemRole = role !== null && (role.slug === "full-access" || role.system === true);
        const isPluginRole = role !== null && (role.plugin ?? false);

        return {
            selectedRole: this._selectedRole,
            loading: this._loading,
            saving: this._saving,
            showForm: this._showForm,
            canModify: !isSystemRole && !isPluginRole,
            isSystemRole,
            form: this._form.vm
        };
    }

    get list(): ListPresenter.Interface<Role> {
        return this._listPresenter;
    }

    init(): void {
        const dataSource = new RolesDataSource(this.listRolesUseCase, this.cache);

        this._listPresenter.init({
            dataSource,
            initialSort: { field: "createdOn", direction: "DESC" },
            limit: 1000,
            itemLabel: { singular: "role", plural: "roles" },
            assistant: {
                view: () => "Roles in Access Management",
                rowTitle: role => role.name,
                details: () => this.describeForAssistant()
            }
        });
    }

    dispose(): void {
        this.deselect();
        this._listPresenter.dispose();
    }

    /** The open role, by the id the role tools take as `roleId`. */
    private describeForAssistant(): Record<string, unknown> {
        if (this._selectedRole) {
            return { openRoleId: this._selectedRole.id };
        }
        if (this._showForm) {
            return { editing: "a new role, not saved yet" };
        }
        return {};
    }

    async selectRole(id: string): Promise<void> {
        const run = ++this._selectRun;
        runInAction(() => {
            this._loading = true;
            this._showForm = true;
        });

        try {
            const roleResult = await this.getRoleUseCase.execute(id);
            if (roleResult.isFail()) {
                throw roleResult.error;
            }
            const role = roleResult.value;
            if (run !== this._selectRun) {
                return;
            }
            const isSystemRole = role.slug === "full-access" || role.system === true;
            const isPluginRole = role.plugin ?? false;
            const canModify = !isSystemRole && !isPluginRole;

            runInAction(() => {
                this._selectedRole = role;
                this._form = this.buildForm(false, canModify, role.id);
                this._form.setData({
                    name: role.name,
                    slug: role.slug,
                    description: role.description ?? "",
                    permissions: role.permissions || []
                });
            });
        } finally {
            if (run === this._selectRun) {
                runInAction(() => {
                    this._loading = false;
                });
            }
        }
    }

    createNew(): void {
        this._selectRun++;
        this._loading = false;
        this._selectedRole = null;
        this._form = this.buildForm(true, true, "new");
        this._showForm = true;
    }

    deselect(): void {
        this._selectRun++;
        this._loading = false;
        this._selectedRole = null;
        this._showForm = false;
    }

    async save(): Promise<Role | null> {
        const data = await this._form.submit<Role>();
        if (!data) {
            return null;
        }

        runInAction(() => {
            this._saving = true;
        });

        try {
            const isUpdate = this._selectedRole !== null && this._selectedRole.createdOn;

            if (isUpdate) {
                const roleResult = await this.updateRoleUseCase.execute(this._selectedRole!.id, {
                    name: data.name as string,
                    description: data.description as string,
                    permissions: data.permissions
                });
                if (roleResult.isFail()) {
                    throw roleResult.error;
                }
                const role = roleResult.value;
                runInAction(() => {
                    this._selectedRole = role;
                });
                return role;
            } else {
                const roleResult = await this.createRoleUseCase.execute({
                    name: data.name as string,
                    slug: data.slug as string,
                    description: data.description as string,
                    permissions: data.permissions
                });
                if (roleResult.isFail()) {
                    throw roleResult.error;
                }
                const role = roleResult.value;
                runInAction(() => {
                    this._selectedRole = role;
                    this._form = this.buildForm(false, true, role.id);
                    this._form.setData({
                        name: role.name,
                        slug: role.slug,
                        description: role.description ?? "",
                        permissions: role.permissions || []
                    });
                });
                return role;
            }
            // Errors deliberately propagate to the caller, which reports them to the user. This
            // used to be a bare `catch { return null }`, and `null` is also what `save()` returns
            // when client-side validation fails - so a rejected request looked to the view exactly
            // like a form that had not been submitted, and failed silently.
        } finally {
            runInAction(() => {
                this._saving = false;
            });
        }
    }

    async deleteRole(id: string): Promise<void> {
        const result = await this.deleteRoleUseCase.execute(id);
        if (result.isFail()) {
            throw result.error;
        }

        runInAction(() => {
            if (this._selectedRole !== null && this._selectedRole.id === id) {
                this._selectedRole = null;
                this._showForm = false;
            }
        });
    }

    private buildForm(isNew: boolean, canModify: boolean, entityId?: string): IFormModel {
        return this.formModelFactory.create({
            fields: fields => ({
                name: fields
                    .text()
                    .label("Name")
                    .required("Name is required.")
                    .disabled(!canModify)
                    .onBlur((value, { form }) => {
                        const slugValue = form.field("slug").getValue();
                        if (slugValue || !value) {
                            return;
                        }
                        form.field("slug").setValue(this.stringFormatter.slugify(String(value)));
                    }),
                slug: fields
                    .text()
                    .label("Slug")
                    .required("Slug is required.")
                    .disabled(!isNew || !canModify),
                description: fields
                    .text()
                    .label("Description")
                    .defaultValue("")
                    .schema(
                        z.string().max(500, "Description cannot be longer than 500 characters.")
                    )
                    .renderer("textarea")
                    .disabled(!canModify),
                permissions: fields
                    .permissions()
                    .label("Permissions")
                    .renderer("permissions", { id: entityId || "new" })
                    .hiddenWhen(() => {
                        const role = this._selectedRole;
                        return (
                            role !== null && (role.slug === "full-access" || role.system === true)
                        );
                    })
            }),
            layout: layout => [
                layout.row("name", "slug"),
                layout.row("description"),
                layout.row("permissions")
            ]
        });
    }
}

export const RolesPresenter = Abstraction.createImplementation({
    implementation: RolesPresenterImpl,
    dependencies: [
        ListPresenter,
        FormModelFactory,
        ListRolesUseCase,
        GetRoleUseCase,
        CreateRoleUseCase,
        UpdateRoleUseCase,
        DeleteRoleUseCase,
        RolesListCache,
        StringFormatter
    ]
});
