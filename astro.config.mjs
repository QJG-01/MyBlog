import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import icon from "astro-icon";
import swup from "@swup/astro";
import expressiveCode from "astro-expressive-code";
import tailwindcss from "@tailwindcss/vite";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeExternalLinks from "rehype-external-links";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import remarkMath from "remark-math";
import { remarkContent } from "./src/plugins/remark-content.mjs";
import { rehypeImageWidth } from "./src/plugins/rehype-image-width.mjs";
import { rehypeWrapTable } from "./src/plugins/rehype-wrap-table.mjs";

export default defineConfig({
	site: "https://mizuki.mysqil.com/",
	integrations: [svelte(), sitemap(), swup(), icon(), expressiveCode()],
	markdown: {
		remarkPlugins: [remarkMath, remarkContent],
		rehypePlugins: [
			rehypeSlug,
			rehypeAutolinkHeadings,
			[rehypeExternalLinks, { target: "_blank", rel: ["noopener", "noreferrer"] }],
			rehypeKatex,
			rehypeImageWidth,
			rehypeWrapTable,
		],
	},
	vite: {
		plugins: [tailwindcss()],
	},
});
