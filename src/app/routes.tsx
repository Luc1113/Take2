import { createBrowserRouter } from "react-router";
import { Root } from "./pages/Root";
import { Home } from "./pages/Home";
import { Staff } from "./pages/Staff";
import { Media } from "./pages/Media";
import { IntensivePackages } from "./pages/IntensivePackages";
import { NotFound } from "./pages/NotFound";

export const router = createBrowserRouter([
  {
    // Loaded on demand so visitors never download the admin code.
    path: "/admin",
    lazy: async () => ({ Component: (await import("./pages/Admin")).Admin }),
    HydrateFallback: () => null,
  },
  {
    path: "/",
    Component: Root,
    children: [
      { index: true, Component: Home },
      { path: "staff", Component: Staff },
      { path: "media", Component: Media },
      { path: "build-schedule", Component: IntensivePackages },
      { path: "*", Component: NotFound },
    ],
  },
]);
