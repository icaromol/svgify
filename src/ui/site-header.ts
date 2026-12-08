import { createLanguageSelect } from "./language-select";
import { createThemeSelect } from "./theme-select";

export function mountHeader(root: HTMLElement): void {
  const header = document.createElement("header");
  header.className = "site-top";

  const logo = document.createElement("a");
  logo.className = "site-logo";
  logo.href = "/";
  logo.setAttribute("aria-label", "Svgify");

  const controls = document.createElement("div");
  controls.className = "site-controls";
  controls.append(createThemeSelect(), createLanguageSelect());

  header.append(logo, controls);
  root.append(header);
}
