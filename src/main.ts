import { cancelTrace, traceImage } from "./inkvec";
import "./style.css";

const NODE_WARNING_THRESHOLD = 500;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element #${id}`);
  return found as T;
}

const dropzone = element<HTMLLabelElement>("dropzone");
const input = element<HTMLInputElement>("file");
const status = element<HTMLParagraphElement>("status");
const result = element<HTMLElement>("result");
const original = element<HTMLImageElement>("original");
const vector = element<HTMLImageElement>("vector");
const download = element<HTMLButtonElement>("download");
const details = element<HTMLParagraphElement>("details");
const warning = element<HTMLParagraphElement>("complexity");

let originalUrl: string | undefined;
let vectorUrl: string | undefined;
let downloadName = "logo.svg";
let run = 0;

function setStatus(message: string, kind: "idle" | "busy" | "error" = "idle") {
  status.textContent = message;
  status.dataset.kind = kind;
}

function resetResult() {
  result.hidden = true;
  warning.hidden = true;
  download.disabled = true;
  download.textContent = "Download SVG";
  downloadName = "logo.svg";
  details.textContent = "";
  original.removeAttribute("src");
  vector.removeAttribute("src");
  if (originalUrl) URL.revokeObjectURL(originalUrl);
  if (vectorUrl) URL.revokeObjectURL(vectorUrl);
  originalUrl = undefined;
  vectorUrl = undefined;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function convert(file: File) {
  const current = ++run;
  cancelTrace();
  resetResult();

  if (!file.type.startsWith("image/")) {
    setStatus("Choose a PNG or JPG image.", "error");
    return;
  }

  setStatus("Reading image…", "busy");
  originalUrl = URL.createObjectURL(file);
  original.src = originalUrl;

  try {
    setStatus("Vectorizing…", "busy");
    const trace = await traceImage(file);
    if (current !== run) return;

    const blob = new Blob([trace.svg], { type: "image/svg+xml" });
    vectorUrl = URL.createObjectURL(blob);
    vector.src = vectorUrl;

    const name = file.name.replace(/\.[^.]+$/, "") || "logo";
    downloadName = `${name}.svg`;
    download.disabled = false;
    download.textContent = `Download ${downloadName}`;

    details.textContent = `${trace.nodes} nodes · ${formatBytes(blob.size)} · ${(trace.milliseconds / 1000).toFixed(1)} s`;

    if (trace.nodes > NODE_WARNING_THRESHOLD) {
      warning.textContent = `This result has ${trace.nodes} nodes, so it may be hard to edit. Try a simpler logo or a cleaner source image.`;
      warning.hidden = false;
    }

    result.hidden = false;
    setStatus("");
  } catch (error) {
    if (current !== run) return;
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`Could not vectorize this image: ${message}`, "error");
    result.hidden = true;
  }
}

function onFile(file: File | undefined) {
  if (!file) return;
  void convert(file);
}

download.addEventListener("click", () => {
  if (!vectorUrl) return;
  const link = document.createElement("a");
  link.href = vectorUrl;
  link.download = downloadName;
  link.click();
});

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("is-over");
});
dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("is-over");
});
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("is-over");
  onFile(event.dataTransfer?.files[0]);
});
input.addEventListener("change", () => {
  onFile(input.files?.[0]);
  input.value = "";
});
