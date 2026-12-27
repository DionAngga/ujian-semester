"use client";

import { useEffect, useRef, useState } from "react";

type PdfDoc = {
  numPages: number;
  destroy: () => Promise<void> | void;
  getPage: (pageNumber: number) => Promise<PdfPage>;
};

type PdfPage = {
  getViewport: (params: { scale: number }) => { width: number; height: number };
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
    transform?: number[];
  }) => { promise: Promise<void>; cancel: () => void };
};

export function PdfViewer({ fileId }: { fileId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PdfDoc | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("Menyiapkan halaman soal…");
  const [page, setPage] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(() => setWidth(frame.clientWidth));
    observer.observe(frame);
    setWidth(frame.clientWidth);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setMessage("Menyiapkan halaman soal…");
    setPage(1);
    setNumPages(1);

    async function load() {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const probe = await fetch(`/api/pdf/${encodeURIComponent(fileId)}`, {
          headers: { Range: "bytes=0-0" },
          cache: "no-store",
        });
        if (probe.status === 401 || probe.status === 403) {
          throw new Error("Ujian belum dimulai atau sudah diakhiri.");
        }
        if (!probe.ok && probe.status !== 206) throw new Error("Soal tidak bisa diambil.");
        const total = Number(/\/(\d+)\s*$/.exec(probe.headers.get("content-range") ?? "")?.[1]);
        if (!total) throw new Error("Ukuran soal tidak terbaca.");

        const transport = new pdfjs.PDFDataRangeTransport(total, null);
        transport.requestDataRange = (begin: number, end: number) => {
          void fetch(`/api/pdf/${encodeURIComponent(fileId)}`, {
            headers: { Range: `bytes=${begin}-${end - 1}` },
            cache: "no-store",
          })
            .then(async (response) => {
              if (!response.ok && response.status !== 206) {
                throw new Error(
                  response.status === 403 || response.status === 401
                    ? "Ujian belum dimulai atau sudah diakhiri."
                    : "Bagian soal gagal diambil.",
                );
              }
              transport.onDataRange(begin, new Uint8Array(await response.arrayBuffer()));
            })
            .catch((error: unknown) => {
              if (!cancelled) {
                setStatus("error");
                setMessage(error instanceof Error ? error.message : "Bagian soal gagal diambil.");
              }
            });
        };

        const task = pdfjs.getDocument({
          range: transport,
          disableStream: true,
          disableAutoFetch: true,
          rangeChunkSize: 2 * 1024 * 1024,
        });
        const doc = (await task.promise) as unknown as PdfDoc;
        if (cancelled) {
          await doc.destroy();
          return;
        }
        docRef.current = doc;
        setNumPages(Math.max(1, doc.numPages));
        setStatus("ready");
      } catch (error) {
        if (cancelled) return;
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Soal tidak bisa ditampilkan.");
      }
    }

    void load();
    return () => {
      cancelled = true;
      const doc = docRef.current;
      docRef.current = null;
      void doc?.destroy();
    };
  }, [fileId]);

  useEffect(() => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || status !== "ready" || width < 40) return;

    const safePage = Math.min(Math.max(page, 1), numPages);
    let cancelled = false;
    let task: { promise: Promise<void>; cancel: () => void } | null = null;

    async function paint() {
      const pdfPage = await doc!.getPage(safePage);
      if (cancelled) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const scale = (Math.min(width, 920) / base.width) * zoom;
      const viewport = pdfPage.getViewport({ scale });
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.floor(viewport.width * pixelRatio);
      canvas!.height = Math.floor(viewport.height * pixelRatio);
      canvas!.style.width = `${viewport.width}px`;
      canvas!.style.height = `${viewport.height}px`;
      const context = canvas!.getContext("2d");
      if (!context) return;
      task = pdfPage.render({
        canvasContext: context,
        viewport,
        transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0],
      });
      try {
        await task.promise;
      } catch (error) {
        const name = error instanceof Error ? error.name : "";
        if (!cancelled && name !== "RenderingCancelledException") {
          setStatus("error");
          setMessage("Halaman soal gagal digambar.");
        }
      }
    }

    void paint();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [page, numPages, status, width, zoom]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      if (event.key === "ArrowRight") setPage((current) => Math.min(numPages, current + 1));
      if (event.key === "ArrowLeft") setPage((current) => Math.max(1, current - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [numPages]);

  const nomor = Array.from({ length: numPages }, (_, index) => index + 1);

  return (
    <div>
      <div className="sticky top-[4.25rem] z-20 -mx-4 mb-4 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1 || status !== "ready"}
            className="min-h-11 flex-1 rounded-full border border-line bg-card px-3 py-2 text-sm disabled:opacity-40 sm:flex-none"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(numPages, current + 1))}
            disabled={page >= numPages || status !== "ready"}
            className="min-h-11 flex-1 rounded-full border border-line bg-card px-3 py-2 text-sm disabled:opacity-40 sm:flex-none"
          >
            Berikutnya
          </button>
          <p className="px-1 text-sm tabular-nums text-ink/70" aria-live="polite">
            Halaman {page} / {numPages}
          </p>
          <div className="flex items-center gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={() => setZoom((current) => Math.max(0.8, Number((current - 0.1).toFixed(2))))}
              className="h-11 w-11 rounded-full border border-line bg-card"
              aria-label="Perkecil"
            >
              −
            </button>
            <span className="w-12 text-center text-sm tabular-nums">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((current) => Math.min(2, Number((current + 0.1).toFixed(2))))}
              className="h-11 w-11 rounded-full border border-line bg-card"
              aria-label="Perbesar"
            >
              +
            </button>
          </div>
        </div>
        {nomor.length > 1 && nomor.length <= 12 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {nomor.map((number) => (
              <button
                key={number}
                type="button"
                onClick={() => setPage(number)}
                className={`min-h-9 rounded-full px-3 py-1 text-sm ${
                  number === page ? "bg-moss text-paper" : "bg-white text-ink/70"
                }`}
              >
                {number}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div ref={frameRef} className="overflow-x-auto py-1">
        {status === "error" ? (
          <p className="mx-auto max-w-md rounded-2xl border border-clay/30 bg-white px-4 py-6 text-center text-clay" role="alert">
            {message}
          </p>
        ) : (
          <div className="flex min-w-full justify-center">
            <canvas
              ref={canvasRef}
              className="max-w-none select-none rounded-sm bg-white shadow-sheet"
              role="img"
              aria-label={`Halaman soal ${page}`}
              onContextMenu={(event) => event.preventDefault()}
            />
          </div>
        )}
      </div>
      {status === "loading" ? <p className="mt-4 text-center text-sm text-ink/60">{message}</p> : null}
    </div>
  );
}
