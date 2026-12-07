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

const PT = document.documentElement.lang.toLowerCase().startsWith("pt");

const T = PT
  ? {
      formats: "PNG, JPG, WEBP, GIF, BMP ou AVIF",
      drop: "Solte aqui o logo (PNG, JPG, WEBP, GIF, BMP ou AVIF)",
      hint: "ou clique para escolher o arquivo",
      privacy: "A imagem nunca sai desta aba.",
      original: "Original",
      vector: "SVG",
      download: "Baixar SVG",
      downloadNamed: (n: string) => `Baixar ${n}`,
      reading: "Lendo a imagem…",
      tracing: "Vetorizando…",
      unsupported: (f: string) =>
        `Esse tipo de arquivo não é aceito. Escolha ${f}.`,
      failed: (m: string, f: string) =>
        `Não consegui abrir essa imagem (${m}). Escolha um arquivo ${f} que o seu navegador consiga ler.`,
      heavy: (n: number) =>
        `Esse resultado tem ${n} nós, então pode ser difícil de editar. Tente um logo mais simples ou uma imagem de origem mais limpa.`,
      details: (n: number, size: string, s: string) =>
        `${n} nós · ${size} · ${s} s`,
      alt: "Original",
      altVector: "SVG vetorizado",
    }
  : {
      formats: "PNG, JPG, WEBP, GIF, BMP or AVIF",
      drop: "Drop a PNG, JPG, WEBP, GIF, BMP or AVIF image here",
      hint: "or click to choose a file",
      privacy: "Your image never leaves this tab.",
      original: "Original",
      vector: "SVG",
      download: "Download SVG",
      downloadNamed: (n: string) => `Download ${n}`,
      reading: "Reading image…",
      tracing: "Vectorizing…",
      unsupported: (f: string) =>
        `That file type is not supported. Choose ${f}.`,
      failed: (m: string, f: string) =>
        `Could not read this image (${m}). Choose a ${f} file your browser can decode.`,
      heavy: (n: number) =>
        `This result has ${n} nodes, so it may be hard to edit. Try a simpler logo or a cleaner source image.`,
      details: (n: number, size: string, s: string) =>
        `${n} nodes · ${size} · ${s} s`,
      alt: "Original",
      altVector: "Vectorized SVG",
    };

const FORMATS = T.formats;

const MARKUP = `
  <label class="dropzone" id="dropzone" for="file">
    <input id="file" type="file" accept="${SUPPORTED_TYPES.join(",")}" hidden />
    <span class="dropzone-title">${T.drop}</span>
    <span class="dropzone-hint">${T.hint}</span>
    <span class="privacy">${T.privacy}</span>
  </label>

  <p class="status" id="status" role="status" aria-live="polite"></p>

  <section class="result" id="result" hidden>
    <div class="previews">
      <div class="panel">
        <h2>${T.original}</h2>
        <div class="preview">
          <img id="original" alt="${T.alt}" />
        </div>
      </div>
      <div class="panel">
        <h2>${T.vector}</h2>
        <div class="preview">
          <img id="vector" alt="${T.altVector}" />
        </div>
      </div>
    </div>

    <div class="actions">
      <button class="download" id="download" type="button" disabled>
        ${T.download}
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
    download.textContent = T.download;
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
      setStatus(T.unsupported(FORMATS), "error");
      return;
    }

    setStatus(T.reading, "busy");
    originalUrl = URL.createObjectURL(file);
    original.src = originalUrl;

    try {
      setStatus(T.tracing, "busy");
      const trace = await traceImage(file);
      if (current !== run) return;

      const blob = new Blob([trace.svg], { type: "image/svg+xml" });
      vectorUrl = URL.createObjectURL(blob);
      vector.src = vectorUrl;

      const name = file.name.replace(/\.[^.]+$/, "") || "logo";
      downloadName = `${name}.svg`;
      download.disabled = false;
      download.textContent = T.downloadNamed(downloadName);

      details.textContent = T.details(
        trace.nodes,
        formatBytes(blob.size),
        (trace.milliseconds / 1000).toFixed(1),
      );

      if (trace.nodes > NODE_WARNING_THRESHOLD) {
        warning.textContent = T.heavy(trace.nodes);
        warning.hidden = false;
      }

      result.hidden = false;
      setStatus("");
    } catch (error) {
      if (current !== run) return;
      const message = error instanceof Error ? error.message : String(error);
      setStatus(T.failed(message, FORMATS), "error");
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
