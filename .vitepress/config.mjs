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
          { text: "Building", link: "/building", collapsed: false,
            items:[
              {text: "Project Setup", link: "/building#project-setup" },
              {text: "Windows", link: "/building#windows" },
              {text: "Linux", link: "/building#linux" },
            ]
          }
        ],
      },
      {
        text: "Reference",
        items: [
          { text: "Architecture", link: "/architecture" },
          { text: "Configuration", link: "/configuration" },
          { text: "Compatibility", link: "/compatibility" },
          { text: "Debugging", link: "/debugging" },
          {
            text: "Modder guide",
            link: "/modder-guide",
            collapsed: false,
            items: [
              { text: "Custom messages", link: "/modder-guide#custom-messages" },
              { text: "Samples", link: "/modder-guide#samples" },
            ],
          },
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