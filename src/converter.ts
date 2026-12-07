import { cancelTrace, traceImage } from "./inkvec";

const NODE_WARNING_THRESHOLD = 500;

const SUPPORTED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/avif",
];

const FORMATS = "PNG, JPG, WEBP, GIF, BMP or AVIF";

const MARKUP = `
  <label class="dropzone" id="dropzone" for="file">
    <input id="file" type="file" accept="${SUPPORTED_TYPES.join(",")}" hidden />
    <span class="dropzone-title">Drop a PNG, JPG, WEBP, GIF, BMP or AVIF image here</span>
    <span class="dropzone-hint">or click to choose a file</span>
    <span class="privacy">Your image never leaves this tab.</span>
  </label>

  <p class="status" id="status" role="status" aria-live="polite"></p>

  <section class="result" id="result" hidden>
    <div class="previews">
      <div class="panel">
        <h2>Original</h2>
        <div class="preview">
          <img id="original" alt="Original" />
        </div>
      </div>
      <div class="panel">
        <h2>SVG</h2>
        <div class="preview">
          <img id="vector" alt="Vectorized SVG" />
        </div>
      </div>
    </div>

    <div class="actions">
      <button class="download" id="download" type="button" disabled>
        Download SVG
      </button>
      <p class="details" id="details"></p>
    </div>

    <p class="warning" id="complexity" role="alert" hidden></p>
  </section>
`;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function mountConverter(root: HTMLElement): void {
  root.innerHTML = MARKUP;

  function element<T extends HTMLElement>(id: string): T {
    const found = root.querySelector<T>(`#${id}`);
    if (!found) throw new Error(`Missing element #${id}`);
    return found;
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

  function setStatus(
    message: string,
    kind: "idle" | "busy" | "error" = "idle",
  ) {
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

  async function convert(file: File) {
    const current = ++run;
    cancelTrace();
    resetResult();

    if (file.type && !SUPPORTED_TYPES.includes(file.type)) {
      setStatus(`That file type is not supported. Choose ${FORMATS}.`, "error");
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
      setStatus(
        `Could not read this image (${message}). Choose a ${FORMATS} file your browser can decode.`,
        "error",
      );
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
}
