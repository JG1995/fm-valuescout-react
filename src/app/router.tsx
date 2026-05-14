import { createBrowserRouter, RouterProvider } from "react-router";
import AppLayout from "@/components/app-layout";

const createAppRouter = () =>
  createBrowserRouter([
    {
      path: "/",
      element: <AppLayout />,
      children: [
        { index: true, lazy: () => import("@/app/routes/home") },
        { path: "search", lazy: () => import("@/app/routes/search") },
        { path: "squad", lazy: () => import("@/app/routes/squad") },
        { path: "squad/table", lazy: () => import("@/app/routes/squad-table") },
        {
          path: "squad/lineup",
          lazy: () => import("@/app/routes/squad-lineup"),
        },
        {
          path: "squad/starting-xi",
          lazy: () => import("@/app/routes/starting-xi"),
        },
        { path: "tactics", lazy: () => import("@/app/routes/tactics") },
        { path: "transfers", lazy: () => import("@/app/routes/transfers") },
        { path: "archetypes", lazy: () => import("@/app/routes/archetypes") },
        {
          path: "custom-metrics",
          lazy: () => import("@/app/routes/custom-metrics"),
        },
        { path: "player/:uid", lazy: () => import("@/app/routes/player") },
        { path: "settings", lazy: () => import("@/app/routes/settings") },
        { path: "help", lazy: () => import("@/app/routes/help") },
        { path: "*", lazy: () => import("@/app/routes/not-found") },
      ],
    },
  ]);

export default function AppRouter() {
  return <RouterProvider router={createAppRouter()} />;
}
