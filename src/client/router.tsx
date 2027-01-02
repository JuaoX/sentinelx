import { createBrowserRouter, type RouteObject } from "react-router";

import { AppShell } from "@/client/features/app/app-shell";
import { DashboardPage } from "@/client/features/app/dashboard-page";
import { RootLayout } from "@/client/features/app/root-layout";
import { ProtectedRoute } from "@/client/features/auth/protected-route";
import { LandingPage } from "@/client/features/landing/landing-page";
import { MonitorCreatePage } from "@/client/features/monitors/monitor-create-page";
import { MonitorDetailPage } from "@/client/features/monitors/monitor-detail-page";
import { MonitorEditPage } from "@/client/features/monitors/monitor-edit-page";
import { NotFoundPage } from "@/client/features/not-found/not-found-page";
import { PublicStatusPage } from "@/client/features/public-status/public-status-page";

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { path: "/", element: <LandingPage /> },
      { path: "/status/:slug", element: <PublicStatusPage /> },
      {
        path: "/app",
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <DashboardPage /> },
              { path: "monitors/new", element: <MonitorCreatePage /> },
              { path: "monitors/:id", element: <MonitorDetailPage /> },
              { path: "monitors/:id/edit", element: <MonitorEditPage /> },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
