import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { RadioGroup } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ForcePublishApp } from "@webiny/workflows/admin/settings/apps/abstractions.js";
import { WorkflowMultiPicker } from "@webiny/workflows/admin/components/picker/WorkflowMultiPicker.js";
import { CmsForcePublishTargetsPresenterFeature } from "./targetsFeature.js";

const ALL = "all";
const PICK = "pick";

/*
 * The targets editor of the CMS row: `All models` or a multi picker of models. The presenter holds
 * the choice, so `Specific models` with nothing picked yet stays chosen; the dialog asks for a target
 * on save.
 */
export const CmsForcePublishTargets = createReactiveComponent(function CmsForcePublishTargets(
    props: ForcePublishApp.RendererProps
) {
    const { value, onChange } = props;
    const { presenter } = useFeature(CmsForcePublishTargetsPresenterFeature);

    useEffect(() => {
        presenter.init(value);
        return () => {
            presenter.dispose();
        };
        // The value is read once, on mount; the presenter owns the choice after that.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [presenter]);

    const vm = presenter.vm;

    let picker: React.ReactNode = null;
    if (vm.mode === "pick") {
        picker = (
            <WorkflowMultiPicker
                label="Models"
                placeholder="Search models"
                values={vm.values}
                selected={vm.selected}
                options={vm.options}
                disabled={false}
                error={vm.failed ? "Could not load models." : null}
                onSearch={search => presenter.search(search)}
                onChange={ids => onChange(presenter.pick(ids))}
            />
        );
    }

    return (
        <div data-testid="cms-force-publish-targets" className="flex flex-col gap-sm">
            <RadioGroup
                label="Applies to"
                items={[
                    { label: "All models", value: ALL },
                    { label: "Specific models", value: PICK }
                ]}
                value={vm.mode}
                onChange={choice => {
                    if (choice === ALL) {
                        onChange(presenter.chooseAll());
                        return;
                    }
                    onChange(presenter.choosePick());
                }}
            />
            {picker}
        </div>
    );
});
