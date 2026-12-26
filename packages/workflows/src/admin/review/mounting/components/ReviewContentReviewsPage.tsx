import React from "react";
import { useEffect } from "react";
import Helmet from "react-helmet";
import { OverlayLoader } from "@webiny/admin-ui";
import { AdminConfig } from "@webiny/app-admin";
import { AdminLayout } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import { useRoute } from "@webiny/app-admin";
import { ReviewListView } from "~/admin/review/presentation/reviewList/components/ReviewListView.js";
import { ReviewListRoute } from "~/admin/review/presentation/reviewList/ReviewListRoute.js";
import type { ReviewListRouteParams } from "~/admin/review/presentation/reviewList/abstractions.js";
import type { ReviewContentReviewsRouteProps } from "./ReviewContentReviewsRoute.js";

export const ReviewContentReviewsPage = createReactiveComponent(
    (props: ReviewContentReviewsRouteProps) => {
        const { route, app, rowProvider, showContentType, contentTypes } = props;
        const { route: matched, replaceRouteParams } = useRoute(route);
        const scopeParam = matched?.params?.scope;
        const stateParam = matched?.params?.state;
        const scope =
            typeof scopeParam === "string" ? ReviewListRoute.parseScope(scopeParam) : null;
        const state =
            typeof stateParam === "string" ? ReviewListRoute.parseState(stateParam) : null;

        const onRouteChange = (params: ReviewListRouteParams) => {
            replaceRouteParams((current: Record<string, unknown>) => {
                return { ...current, scope: params.scope, state: params.state };
            });
        };

        useEffect(() => {
            void contentTypes.init();
        }, [contentTypes]);

        const vm = contentTypes.vm;
        let view: React.ReactNode = <OverlayLoader />;
        if (!vm.loading) {
            view = (
                <ReviewListView
                    app={app}
                    rowProvider={rowProvider}
                    namespaces={vm.namespaces}
                    showContentType={showContentType}
                    contentTypeFilter={showContentType ? { options: vm.options } : null}
                    initialScope={scope}
                    initialState={state}
                    onRouteChange={onRouteChange}
                />
            );
        }

        return (
            <AdminLayout>
                <Helmet>
                    <title>Content Reviews</title>
                </Helmet>
                <AdminConfig.Breadcrumb name={props.breadcrumbName} label="Content Reviews" />
                {view}
            </AdminLayout>
        );
    }
);
