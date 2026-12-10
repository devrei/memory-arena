import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/index.tsx"), // sends visitors to their language
  route(":lang", "routes/home.tsx"),
] satisfies RouteConfig;
