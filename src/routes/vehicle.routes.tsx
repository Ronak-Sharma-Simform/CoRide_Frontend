import Register from "@/pages/vehicle/Register";
import { RouteObject } from "react-router-dom";
export const vehicleRoutes: RouteObject[] = [
  {
    path: "/vehicle/register",
    element: <Register onSuccess={() => undefined} />,
  },
];
