import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/index.tsx"), // sends visitors to their language
  route("sitemap.xml", "routes/sitemap.ts"), // every page, for search engines
  route(":lang", "routes/home.tsx"), // the landing page
  route(":lang/games", "routes/games.tsx"), // every recorded game
  route(":lang/replays/:id", "routes/replay.tsx"), // one recorded game, flip by flip
  route(":lang/cards", "routes/cards.tsx"), // the image set
  route(":lang/how", "routes/how.tsx"), // how a turn works and how mistakes are sorted
] satisfies RouteConfig;
