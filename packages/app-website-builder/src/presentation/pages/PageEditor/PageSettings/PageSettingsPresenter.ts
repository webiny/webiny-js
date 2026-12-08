import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { toJS } from "mobx";
import { FormModelFactory } from "@webiny/app-admin";
import { FormModel } from "@webiny/app-admin";
import { PageSettingsPresenter as PresenterAbstraction } from "./abstractions.js";
import { PageSettingsGroup } from "./abstractions.js";
import { PageSettingsGroupModifier } from "./abstractions.js";

type FieldsFactory = (
    fields: FormModelFactory.FieldBuilderRegistry
) => Record<string, FormModelFactory.FieldBuilder>;

type LayoutFactory = (layout: FormModelFactory.LayoutBuilder) => FormModel.LayoutNodeBuilder[];

interface CollectedGroup {
    group: PageSettingsGroup.Interface;
    fieldsFns: FieldsFactory[];
    layoutFns: LayoutFactory[];
}

class PageSettingsPresenterImpl implements PresenterAbstraction.Interface {
    private form: FormModel.Interface | null = null;
    private error: string | null = null;
    private originalData: PageSettingsGroup.PageDocument | null = null;

    constructor(
        private factory: FormModelFactory.Interface,
        private groups: PageSettingsGroup.Interface[],
        private modifiers: PageSettingsGroupModifier.Interface[] | undefined
    ) {
        makeAutoObservable(this, { vm: computed }, { autoBind: true });
    }

    get vm(): PresenterAbstraction.ViewModel {
        return {
            form: this.form ? this.form.vm : null,
            error: this.error
        };
    }

    init(data: PageSettingsGroup.PageDocument): void {
        this.error = null;
        this.originalData = data;

        this.form = this.buildForm();

        const mapped: Record<string, any> = {};
        for (const group of this.groups) {
            mapped[group.name] = group.mapToForm(data);
        }

        for (const modifier of this.modifiers ?? []) {
            if (modifier.mapToForm) {
                const modData = modifier.mapToForm(data);
                mapped[modifier.group] = { ...mapped[modifier.group], ...modData };
            }
        }

        this.form.setData(mapped);
    }

    async submit(): Promise<PageSettingsGroup.PageDocument | false> {
        if (!this.form || !this.originalData) {
            return false;
        }

        const data = await this.form.submit<Record<string, any>>();
        if (!data) {
            return false;
        }

        const doc = structuredClone(toJS(this.originalData));

        for (const group of this.groups) {
            group.mapFromForm(data[group.name] ?? {}, doc);
        }

        for (const modifier of this.modifiers ?? []) {
            if (modifier.mapFromForm) {
                modifier.mapFromForm(data[modifier.group] ?? {}, doc);
            }
        }

        return doc;
    }

    private collectGroups(): CollectedGroup[] {
        return this.groups.map(group => {
            const fieldsFns: FieldsFactory[] = [];
            const layoutFns: LayoutFactory[] = [];

            const builder: PageSettingsGroup.FormBuilder = {
                fields(fn: FieldsFactory) {
                    fieldsFns.push(fn);
                },
                layout(fn: LayoutFactory) {
                    layoutFns.push(fn);
                }
            };

            group.buildForm(builder);

            for (const modifier of this.modifiers ?? []) {
                if (modifier.group === group.name) {
                    modifier.modifyForm(builder);
                }
            }

            return { group, fieldsFns, layoutFns };
        });
    }

    private buildForm() {
        const collected = this.collectGroups();

        return this.factory.create({
            fields: fields => {
                const result: Record<string, FormModelFactory.FieldBuilder> = {};
                for (const { group, fieldsFns } of collected) {
                    if (fieldsFns.length === 0) {
                        continue;
                    }
                    result[group.name] = fields
                        .object()
                        .label(group.label)
                        .renderer("passthrough")
                        .fields(registry => {
                            const merged: Record<string, FormModelFactory.FieldBuilder> = {};
                            for (const fn of fieldsFns) {
                                Object.assign(merged, fn(registry));
                            }
                            return merged;
                        });
                }
                return result;
            },
            layout: layout => {
                if (collected.length === 0) {
                    return [];
                }

                const tabsBuilder = layout.tabs("settings-tabs").renderer("tabsVertical");

                for (const { group, layoutFns } of collected) {
                    tabsBuilder.tab(group.name, tab => {
                        tab.label(group.label);
                        if (group.description) {
                            tab.description(group.description);
                        }
                        if (group.icon) {
                            tab.icon(group.icon);
                        }
                        tab.layout(l => {
                            if (layoutFns.length > 0) {
                                return [
                                    l.object(group.name, inner => {
                                        return layoutFns.flatMap(fn => fn(inner));
                                    })
                                ];
                            }

                            return [l.row(group.name)];
                        });
                    });
                }

                return [tabsBuilder];
            }
        });
    }
}

export const PageSettingsPresenterRegistration = PresenterAbstraction.createImplementation({
    implementation: PageSettingsPresenterImpl,
    dependencies: [
        FormModelFactory,
        [PageSettingsGroup, { multiple: true }],
        [PageSettingsGroupModifier, { multiple: true, optional: true }]
    ]
});
