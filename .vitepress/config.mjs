import { defineConfig } from "vitepress";

const GITHUB_REPO = "Jyan-sei/casualties-together-docs";

export default defineConfig({
  title: "Casualties: Together",
  description: "Modder documentation for the Casualties Unknown multiplayer mod on Casu Together.",
  base: "/docs/",
  srcDir: "docs",
  lang: "en-US",
  appearance: "force-dark",
  themeConfig: {
    nav: [
      { text: "Casu Together", link: "https://github.com/creaturefeaturelarry/casualties-together" },
      { text: "Skin editor", link: "https://casutogether.com/skineditor/" },
      { text: "Save editor", link: "https://casutogether.com/saveeditor/" },
      { text: "Roadmap", link: "https://casutogether.com/roadmap/" },
    ],
    sidebar: [
      {
        text: "Getting started",
        items: [
          { text: "Introduction", link: "/" },
          { text: "Installation", link: "/installation" },
          { text: "Quick start", link: "/quick-start" },
        ],
      },
      {
        text: "Reference",
        items: [
          { text: "Architecture", link: "/architecture" },
          { text: "Configuration", link: "/configuration" },
          { text: "Modder guide", link: "/modder-guide" },
          { text: "Compatibility", link: "/compatibility" },
          { text: "Debugging", link: "/debugging" },
          { text: "Changelog", link: "/changelog" },
        ],
      },
    ],
    socialLinks: [{ icon: "github", link: `https://github.com/${GITHUB_REPO}` }],
    editLink: {
      pattern: `https://github.com/${GITHUB_REPO}/edit/main/docs/:path`,
      text: "Edit this page on GitHub",
    },
  },
});