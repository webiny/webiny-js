import React from "react";
import { useEffect } from "react";
import { useLayoutEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Select } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app";
import { ModelOptionsPresenterFeature } from "~/admin/presentation/ModelOptions/feature.js";

export interface ModelSelectProps {
    /** The stored model id; empty when none is picked. */
    value: string;
    /** `name` is the picked model's, `null` when it is not listed. */
    onChange(modelId: string, name: string | null): void;
    /**
     * The picked model's name, `null` when none is picked or it is not listed. Not called while
     * the models could not be read: nothing is known about the stored model then.
     */
    onNameChange(name: string | null): void;
    error?: string;
    readOnly: boolean;
}

export const ModelSelect = createReactiveComponent((props: ModelSelectProps) => {
    const { value, onChange, onNameChange, error, readOnly } = props;
    const { presenter } = useFeature(ModelOptionsPresenterFeature);
    const { vm } = presenter;

    // Before paint, so the options never show another model than the stored one.
    useLayoutEffect(() => {
        presenter.follow(value);
    }, [presenter, value]);

    useEffect(() => {
        presenter.load();
        return () => presenter.dispose();
    }, [presenter]);

    useEffect(() => {
        // Read live: the render's `vm` predates the `load` started above.
        const { modelName } = presenter.vm;
        if (modelName === undefined) {
            return;
        }
        onNameChange(modelName);
    }, [presenter, vm.loading, vm.models, vm.error, value, onNameChange]);

    const message = error ?? vm.error;

    const onPick = (modelId: string) => {
        const model = vm.models.find(item => item.modelId === modelId);
        onChange(modelId, model?.name ?? null);
    };

    return (
        <div data-node-field={"modelId"}>
            <Select
                label={"Model"}
                required={true}
                displayResetAction={false}
                options={vm.options}
                value={value || undefined}
                validation={message ? { isValid: false, message } : undefined}
                disabled={readOnly}
                onChange={onPick}
            />
        </div>
    );
});
