import React from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { Drawer } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { FormView } from "@webiny/app-admin";
import { useLayoutRenderers } from "@webiny/app-admin";
import type { LayoutRenderers } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { SwitchAutomationDialog } from "~/admin/editor/presentation/stepForm/components/SwitchAutomationDialog.js";
import { PEOPLE_TAB } from "~/admin/editor/presentation/stepForm/peopleTabs.js";
import { STEP_FORM_RENDERER } from "~/admin/editor/presentation/stepForm/stepFormRendererNames.js";
import { StepDrawerPresenterFeature } from "./feature.js";
import { StepDrawerLayout } from "./StepDrawerLayout.js";
import { StepDrawerBanners } from "./StepDrawerBanners.js";
import { StepDrawerTabsRenderer } from "./StepDrawerTabsRenderer.js";
import { StepDrawerWarnings } from "./StepDrawerWarnings.js";

export interface StepDrawerProps {
    stepId: string | null;
}

export const StepDrawer = createReactiveComponent(function StepDrawer(props: StepDrawerProps) {
    const { stepId } = props;
    const { presenter } = useFeature(StepDrawerPresenterFeature);
    const defaultLayoutRenderers = useLayoutRenderers();
    const layoutRenderers = useMemo((): LayoutRenderers => {
        return { ...defaultLayoutRenderers, [STEP_FORM_RENDERER.stepTabs]: StepDrawerTabsRenderer };
    }, [defaultLayoutRenderers]);

    useEffect(() => {
        if (stepId === null) {
            presenter.close();
            return;
        }
        presenter.open(stepId);
    }, [presenter, stepId]);

    useEffect(() => {
        return () => {
            presenter.dispose();
        };
    }, [presenter]);

    const { vm } = presenter;

    if (!vm.open) {
        return null;
    }

    const activeTabId = StepDrawerLayout.activeTabId(vm.form);

    let tabWarnings: React.ReactNode = null;
    if (activeTabId === PEOPLE_TAB.assignment) {
        tabWarnings = <StepDrawerWarnings warnings={StepDrawerLayout.levelWarnings(vm.warnings)} />;
    }

    return (
        <Drawer
            open
            modal
            width={"560px"}
            title={vm.title}
            description={vm.subtitle}
            bodyPadding
            headerSeparator
            footerSeparator
            onClose={() => presenter.dismiss()}
            info={<Text size={"sm"}>{vm.footerText}</Text>}
            actions={
                <Drawer.ConfirmButton
                    text={vm.doneLabel}
                    onClick={() => {
                        void presenter.done();
                    }}
                />
            }
        >
            <div
                data-testid={"step-drawer-body"}
                className={cn("flex flex-col gap-md", activeTabId === null && "pt-md")}
            >
                <StepDrawerBanners
                    licenceAlert={vm.licenceAlert}
                    notice={vm.notice}
                    topError={vm.topError}
                    errorTab={vm.errorTab}
                    activeTabId={activeTabId}
                    onShowErrorTab={() => presenter.showErrorTab()}
                />
                {vm.form && (
                    <FormView
                        name={"Workflow step"}
                        form={vm.form}
                        layoutRenderers={layoutRenderers}
                    />
                )}
                {tabWarnings}
            </div>
            {vm.switchConfirmation && (
                <SwitchAutomationDialog
                    confirmation={vm.switchConfirmation}
                    onConfirm={() => presenter.confirmSwitch()}
                    onCancel={() => presenter.cancelSwitch()}
                />
            )}
        </Drawer>
    );
});
