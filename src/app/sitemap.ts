import type { MetadataRoute } from "next";
import { articles, site } from "@/data/siteConfig";

// Absolute URLs need an origin; the default is this repo's GitHub Pages home.
// Override with NEXT_PUBLIC_SITE_URL (and NEXT_PUBLIC_BASE_PATH) elsewhere.
const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sp4aceman.github.io";
const base = `${origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}`.replace(/\/$/, "");

// Routes that exist but are deliberately not in `site.navLinks` (so not in the
// MENU): `/coolstuff` is reached from the Projects screen's footer button.
const unlistedRoutes = ["/coolstuff"];

// `output: 'export'` requires metadata routes to be forced static.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...site.navLinks.map((link) => link.href), ...unlistedRoutes];
  const pages = [...new Set(paths)].map((href) => ({
    url: `${base}${href === "/" ? "/" : `${href}/`}`,
  }));

  const posts = articles.map((article) => ({
    url: `${base}/news/${encodeURIComponent(article.slug)}/`,
    lastModified: article.date,
  }));

  return [...pages, ...posts];
}
