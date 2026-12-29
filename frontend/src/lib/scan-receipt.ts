import { createWorker, OEM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";

export async function readReceipt(file: File, progress: (message: string) => void, signal: AbortSignal) {
  signal.throwIfAborted();
  // Tesseract reports some language initialization failures only to errorHandler.
  const worker = await new Promise<Awaited<ReturnType<typeof createWorker>>>((resolve, reject) => {
    createWorker("eng", OEM.LSTM_ONLY, {
      errorHandler: reject,
      langPath: "/ocr",
      workerPath, corePath, workerBlobURL: false, cacheMethod: "none",
      logger: event => {
        if (event.status === "recognizing text" && !signal.aborted) {
          progress("Reading receipt " + Math.round(event.progress * 100) + "%");
        }
      },
    }).then(resolve, reject);
  });
  const stop = () => { void worker.terminate(); };
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", stop, { once: true });
    const result = await worker.recognize(file);
    return result.data.text;
  } finally {
    signal.removeEventListener("abort", stop);
    await worker.terminate();
  }
}
