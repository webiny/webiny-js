import { z } from "zod";
import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { computed } from "mobx";
import { StringFormatter } from "~/features/stringFormatter/abstractions.js";
import { ListPresenter } from "~/presentation/listPresenter/abstractions.js";
import { FormModelFactory } from "~/features/formModel/abstractions.js";
import type { IFormModel } from "~/features/formModel/abstractions.js";
import type { Team } from "~/features/accessManagement/types.js";
import { ListTeamsUseCase } from "~/features/accessManagement/teams/listTeams/abstractions.js";
import { TeamsListCache } from "~/features/accessManagement/teams/listTeams/abstractions.js";
import { GetTeamUseCase } from "~/features/accessManagement/teams/getTeam/abstractions.js";
import { CreateTeamUseCase } from "~/features/accessManagement/teams/createTeam/abstractions.js";
import { UpdateTeamUseCase } from "~/features/accessManagement/teams/updateTeam/abstractions.js";
import { DeleteTeamUseCase } from "~/features/accessManagement/teams/deleteTeam/abstractions.js";
import { TeamsPresenter as Abstraction } from "./abstractions.js";
import { type ITeamsPresenter } from "./abstractions.js";
import { type ITeamsPresenterViewModel } from "./abstractions.js";
import { TeamsDataSource } from "./TeamsDataSource.js";

class TeamsPresenterImpl implements ITeamsPresenter {
    private _selectedTeam: Team | null = null;
    private _loading = false;
    private _saving = false;
    private _showForm = false;
    private _form: IFormModel;
    private _isNew = false;
    /** Bumped by every select, createNew and deselect, so a lookup that resolves after any of them stops there. */
    private _selectRun = 0;

    constructor(
        private _listPresenter: ListPresenter.Interface<Team>,
        private formModelFactory: FormModelFactory.Interface,
        private listTeamsUseCase: ListTeamsUseCase.Interface,
        private getTeamUseCase: GetTeamUseCase.Interface,
        private createTeamUseCase: CreateTeamUseCase.Interface,
        private updateTeamUseCase: UpdateTeamUseCase.Interface,
        private deleteTeamUseCase: DeleteTeamUseCase.Interface,
        private cache: TeamsListCache.Interface,
        private stringFormatter: StringFormatter.Interface
    ) {
        this._form = this.buildForm(false, true);
        makeAutoObservable<
            TeamsPresenterImpl,
            | "formModelFactory"
            | "listTeamsUseCase"
            | "getTeamUseCase"
            | "createTeamUseCase"
            | "updateTeamUseCase"
            | "deleteTeamUseCase"
            | "cache"
            | "stringFormatter"
            | "_selectRun"
        >(this, {
            formModelFactory: false,
            listTeamsUseCase: false,
            getTeamUseCase: false,
            createTeamUseCase: false,
            updateTeamUseCase: false,
            deleteTeamUseCase: false,
            cache: false,
            stringFormatter: false,
            _selectRun: false,
            vm: computed
        });
    }

    get vm(): ITeamsPresenterViewModel {
        const team = this._selectedTeam;
        const systemTeam = team !== null && team.system === true;
        const pluginTeam = team !== null && (team.plugin ?? false);

        return {
            selectedTeam: this._selectedTeam,
            loading: this._loading,
            saving: this._saving,
            showForm: this._showForm,
            canModify: !systemTeam && !pluginTeam,
            form: this._form.vm
        };
    }

    get list(): ListPresenter.Interface<Team> {
        return this._listPresenter;
    }

    init(): void {
        const dataSource = new TeamsDataSource(this.listTeamsUseCase, this.cache);

        this._listPresenter.init({
            dataSource,
            initialSort: { field: "createdOn", direction: "DESC" },
            limit: 1000,
            itemLabel: { singular: "team", plural: "teams" },
            assistant: {
                view: () => "Teams in Access Management",
                rowTitle: team => team.name,
                details: () => this.describeForAssistant()
            }
        });
    }

    dispose(): void {
        this.deselect();
        this._listPresenter.dispose();
    }

    /** The open team, by the id the team tools take as `teamId`. */
    private describeForAssistant(): Record<string, unknown> {
        if (this._selectedTeam) {
            return { openTeamId: this._selectedTeam.id };
        }
        if (this._isNew) {
            return { editing: "a new team, not saved yet" };
        }
        return {};
    }

    async selectTeam(id: string): Promise<void> {
        const run = ++this._selectRun;
        runInAction(() => {
            this._loading = true;
            this._showForm = true;
            this._isNew = false;
        });

        try {
            const teamResult = await this.getTeamUseCase.execute(id);
            if (teamResult.isFail()) {
                throw teamResult.error;
            }
            const team = teamResult.value;
            if (run !== this._selectRun) {
                return;
            }
            const systemTeam = team.system === true;
            const pluginTeam = team.plugin ?? false;
            const canModify = !systemTeam && !pluginTeam;

            runInAction(() => {
                this._selectedTeam = team;
                this._form = this.buildForm(false, canModify);
                this._form.setData({
                    name: team.name,
                    slug: team.slug,
                    description: team.description ?? "",
                    roles: team.roles || []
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
        this._selectedTeam = null;
        this._isNew = true;
        this._form = this.buildForm(true, true);
        this._showForm = true;
    }

    deselect(): void {
        this._selectRun++;
        this._loading = false;
        this._selectedTeam = null;
        this._showForm = false;
        this._isNew = false;
    }

    async save(): Promise<Team | null> {
        const data = await this._form.submit();
        if (!data) {
            return null;
        }

        runInAction(() => {
            this._saving = true;
        });

        try {
            const roles = ((data.roles as any[]) || []).map((r: any) =>
                typeof r === "string" ? r : r.id
            );
            const isUpdate = this._selectedTeam !== null && this._selectedTeam.createdOn;

            if (isUpdate) {
                const teamResult = await this.updateTeamUseCase.execute(this._selectedTeam!.id, {
                    name: data.name as string,
                    description: data.description as string,
                    roles
                });
                if (teamResult.isFail()) {
                    throw teamResult.error;
                }
                const team = teamResult.value;
                runInAction(() => {
                    this._selectedTeam = team;
                });
                return team;
            } else {
                const teamResult = await this.createTeamUseCase.execute({
                    name: data.name as string,
                    slug: data.slug as string,
                    description: data.description as string,
                    roles
                });
                if (teamResult.isFail()) {
                    throw teamResult.error;
                }
                const team = teamResult.value;
                runInAction(() => {
                    this._selectedTeam = team;
                    this._isNew = false;
                    this._form = this.buildForm(false, true);
                    this._form.setData({
                        name: team.name,
                        slug: team.slug,
                        description: team.description ?? "",
                        roles: team.roles || []
                    });
                });
                return team;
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

    async deleteTeam(id: string): Promise<void> {
        const result = await this.deleteTeamUseCase.execute(id);
        if (result.isFail()) {
            throw result.error;
        }

        runInAction(() => {
            if (this._selectedTeam !== null && this._selectedTeam.id === id) {
                this._selectedTeam = null;
                this._showForm = false;
            }
        });
    }

    private buildForm(isNew: boolean, canModify: boolean): IFormModel {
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
                    .renderer("textarea")
                    .defaultValue("")
                    .schema(
                        z.string().max(500, "Description cannot be longer than 500 characters.")
                    )
                    .disabled(!canModify),
                roles: fields
                    .rolesMultiSelect()
                    .label("Roles")
                    .required("Roles are required.")
                    .disabled(!canModify)
            }),
            layout: layout => [
                layout.row("name", "slug"),
                layout.row("description"),
                layout.row("roles")
            ]
        });
    }
}

export const TeamsPresenter = Abstraction.createImplementation({
    implementation: TeamsPresenterImpl,
    dependencies: [
        ListPresenter,
        FormModelFactory,
        ListTeamsUseCase,
        GetTeamUseCase,
        CreateTeamUseCase,
        UpdateTeamUseCase,
        DeleteTeamUseCase,
        TeamsListCache,
        StringFormatter
    ]
});
