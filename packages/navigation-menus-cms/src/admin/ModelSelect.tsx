import React, { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { Select } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import { notAvailableOptions } from "@webiny/navigation-menus/admin/presentation/ListQuery/notAvailableOptions.js";
import { ModelOptionsPresenterFeature } from "~/admin/presentation/ModelOptions/feature.js";
import type { ModelOptionsVm } from "~/admin/presentation/ModelOptions/abstractions.js";

export interface ModelSelectProps {
    /** The stored model id; empty when none is picked. */
    value: string;
    onChange(modelId: string): void;
    /**
     * The picked model's name, `null` when none is picked or it is not listed. Not called while
     * the models could not be read: nothing is known about the stored model then.
     */
    onNameChange(name: string | null): void;
    error?: string;
    readOnly: boolean;
}

/** The described models, then the stored model they cannot show (once they are loaded). */
const modelOptions = (vm: ModelOptionsVm, value: string): SelectOptionDto[] => {
    const options = vm.models.map(model => ({ label: model.name, value: model.modelId }));
    if (vm.loading) {
        return options;
    }
    return notAvailableOptions(options, value ? [value] : []);
};

export const ModelSelect = observer((props: ModelSelectProps) => {
    const { value, onChange, onNameChange, error, readOnly } = props;
    const { presenter } = useFeature(ModelOptionsPresenterFeature);
    const { vm } = presenter;

    useEffect(() => {
        presenter.load();
        return () => presenter.dispose();
    }, [presenter]);

    useEffect(() => {
        // Read live: the render's `vm` predates the `load` started above.
        const { loading, models, error: readError } = presenter.vm;
        if (loading || readError) {
            return;
        }
        const model = models.find(item => item.modelId === value);
        onNameChange(model ? model.name : null);
    }, [presenter, vm.loading, vm.models, vm.error, value, onNameChange]);

    const message = error ?? vm.error;

    // `data-node-field`: a rejected save focuses the field in error (answer 137).
    return (
        <div data-node-field={"modelId"}>
            <Select
                label={"Model"}
                required={true}
                displayResetAction={false}
                options={modelOptions(vm, value)}
                value={value || undefined}
                validation={message ? { isValid: false, message } : undefined}
                disabled={readOnly}
                onChange={(modelId: string) => onChange(modelId)}
            />
        </div>
    );
});
