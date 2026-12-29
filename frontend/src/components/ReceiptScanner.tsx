import { useEffect, useRef, useState } from "react";
import { ScanLine } from "lucide-react";
import { dateKey, localDate } from "@/lib/planner";
import { parseReceipt } from "@/lib/receipt";

export function ReceiptScanner({ disabled, onScan, onBusy }: {
  disabled: boolean;
  onScan: (receipt: ReturnType<typeof parseReceipt>) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [status, setStatus] = useState("");
  const scan = useRef<AbortController | null>(null);
  useEffect(() => () => scan.current?.abort(), []);

  async function scanReceipt(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024) {
      setStatus("Choose a JPG, PNG or WebP image up to 12 MB.");
      return;
    }
    const controller = new AbortController();
    scan.current = controller;
    const { signal } = controller;
    onBusy(true);
    setStatus("Loading the on-device scanner…");
    try {
      const { readReceipt } = await import("@/lib/scan-receipt");
      const text = await readReceipt(file, setStatus, signal);
      if (signal.aborted) return;
      if (!text.trim()) throw new Error("Empty scan");
      const receipt = parseReceipt(text);
      if (receipt.date && (receipt.date > dateKey(new Date()) || dateKey(localDate(receipt.date)) !== receipt.date)) {
        receipt.date = "";
      }
      onScan(receipt);
      setStatus((receipt.amount ? "Check the scanned total." : "No total found. Enter it below.") +
        " Review the date, merchant and category before saving.");
    } catch {
      if (!signal.aborted) setStatus("Couldn’t read this receipt. Try a clearer photo or enter the details below.");
    } finally {
      if (!signal.aborted) onBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-surface-container-low p-3 text-sm font-bold text-primary focus-within:ring-2">
        <ScanLine size={18} /> Scan receipt
        <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void scanReceipt(file);
          }} />
      </label>
      <p role="status" className="text-xs text-on-surface-variant">{status || "Choose a photo to fill in this expense. The image stays on your device."}</p>
    </div>
  );
}
