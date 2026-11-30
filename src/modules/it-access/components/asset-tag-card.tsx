"use client";

import { useRef, useState } from "react";
import { Check, Copy, Download, MapPin, Printer, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AssetQrCode } from "./asset-qr-code";

export interface AssetTagCardProps {
  tag: string;
  brand: string;
  model: string;
  serial?: string;
  categoryName?: string;
  locationName?: string;
  statusLabel?: string;
  specs?: { label: string; value: string }[];
  qrUrl?: string;
  showActions?: boolean;
  className?: string;
}

export function AssetTagCard({
  tag,
  brand,
  model,
  serial = "",
  categoryName = "—",
  locationName = "—",
  qrUrl,
  showActions = true,
  className,
}: AssetTagCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const displayName = [brand.trim(), model.trim()].filter(Boolean).join(" ") || "แบรนด์และรุ่นอุปกรณ์";
  const displayTag = tag.trim() || "สร้างรหัสหลังบันทึก";
  const locText = locationName !== "—" ? locationName : (categoryName !== "—" ? categoryName : "");
  const targetUrl = qrUrl || (typeof window !== "undefined"
    ? `${window.location.origin}/dashboard/it-access/assets?q=${encodeURIComponent(tag.trim() || serial.trim() || "C1RE-IT-ASSET")}`
    : `C1RE-${tag.trim() || serial.trim() || "ASSET"}`);

  // 1. Copy Link handler
  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  }

  // 2. Share handler
  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `ป้ายทรัพย์สิน ${displayTag} - ${displayName}`,
          text: `ป้ายทรัพย์สินอุปกรณ์ IT: ${displayTag} (${displayName}) S/N: ${serial || "—"}`,
          url: targetUrl,
        });
        return;
      } catch {
        // User cancelled or share failed, fallback to copy
      }
    }
    await handleCopyLink();
  }

  // 3. Print Tag handler (Isolated printable iframe)
  function handlePrint() {
    if (!cardRef.current || typeof window === "undefined") return;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const cardHtml = cardRef.current.innerHTML;

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>ป้ายครุภัณฑ์ ${displayTag}</title>
          <style>
            @page {
              size: auto;
              margin: 6mm;
            }
            * {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              background: #ffffff;
              color: #0f172a;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .print-card-wrapper {
              width: 500px;
              border: 1.5px solid #090d16;
              border-radius: 14px;
              background: #090d16;
              color: #f8fafc;
              overflow: hidden;
            }
            .print-card-wrapper * {
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
          </style>
        </head>
        <body>
          <div class="print-card-wrapper">
            ${cardHtml}
          </div>
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => iframe.remove(), 1200);
      }
    }, 400);
  }

  // 4. Download Card as Compact Sticker PNG Image
  async function handleDownload() {
    if (downloading) return;
    setDownloading(true);

    try {
      const width = 1040;
      const height = 340;

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context not available");

      // Card Background
      ctx.fillStyle = "#090d16";
      ctx.beginPath();
      ctx.roundRect(0, 0, width, height, 18);
      ctx.fill();

      // Card Border
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Header Bar Background
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.roundRect(0, 0, width, 62, [18, 18, 0, 0]);
      ctx.fill();

      // Header Border Line
      ctx.strokeStyle = "#1e293b";
      ctx.beginPath();
      ctx.moveTo(0, 62);
      ctx.lineTo(width, 62);
      ctx.stroke();

      // KWth Logo
      ctx.font = "900 24px monospace";
      ctx.fillStyle = "#f43f5e";
      ctx.fillText("KW", 32, 40);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText("th", 74, 40);

      // Divider line in header
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(108, 22);
      ctx.lineTo(108, 44);
      ctx.stroke();

      // Header Titles
      ctx.font = "700 14px monospace";
      ctx.fillStyle = "#f8fafc";
      ctx.fillText("KELLER WILLIAMS TH", 122, 32);
      ctx.font = "600 11px monospace";
      ctx.fillStyle = "#38bdf8";
      ctx.fillText("IT WORKSPACE ASSET", 122, 48);

      // Tag & sky dot
      ctx.font = "700 26px monospace";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(displayTag, 32, 120);
      const tagMetrics = ctx.measureText(displayTag);
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(32 + tagMetrics.width + 14, 111, 6, 0, Math.PI * 2);
      ctx.fill();

      // Device Display Name
      ctx.font = "700 28px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
      ctx.fillStyle = "#f8fafc";
      const truncatedName = displayName.length > 30 ? displayName.slice(0, 29) + "…" : displayName;
      ctx.fillText(truncatedName, 32, 172);

      // Serial Number
      ctx.font = "500 20px monospace";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(`S/N: ${serial.trim() || "—"}`, 32, 220);

      // Location line
      if (locText) {
        ctx.font = "600 19px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillStyle = "#cbd5e1";
        ctx.fillText(locText, 32, 274);
      }

      // Draw QR Code onto Canvas on right
      const qrSvgElement = cardRef.current?.querySelector(".asset-qr-container svg");
      if (qrSvgElement) {
        const svgString = new XMLSerializer().serializeToString(qrSvgElement);
        const qrImage = new Image();
        await new Promise<void>((resolve) => {
          qrImage.onload = () => {
            const qrSize = 224;
            const qrX = width - qrSize - 36;
            const qrY = 82;

            // White rounded box
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.roundRect(qrX, qrY, qrSize, qrSize, 16);
            ctx.fill();

            // Draw QR SVG with balanced ~6% padding
            const pad = Math.round(qrSize * 0.06);
            ctx.drawImage(qrImage, qrX + pad, qrY + pad, qrSize - pad * 2, qrSize - pad * 2);
            resolve();
          };
          qrImage.onerror = () => resolve();
          qrImage.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
        });
      }

      // Trigger file download
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `KWTH-TAG-${tag.trim() || "ASSET"}.png`;
        anchor.click();
        URL.revokeObjectURL(url);
      }, "image/png");
    } catch {
      // Fallback
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className={`space-y-3 ${className ?? ""}`}>
      {/* Action Buttons Toolbar */}
      {showActions && (
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownload}
            disabled={downloading}
            className="h-9 px-3 gap-1.5 text-xs sm:text-sm font-medium"
          >
            <Download className="size-4" />
            {downloading ? "กำลังดาวน์โหลด…" : "Download"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="h-9 px-3 gap-1.5 text-xs sm:text-sm font-medium"
          >
            <Share2 className="size-4" />
            Share
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyLink}
            className="h-9 px-3 gap-1.5 text-xs sm:text-sm font-medium"
          >
            {copied ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
            {copied ? "คัดลอกแล้ว!" : "Copy Link"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="h-9 px-3 gap-1.5 text-xs sm:text-sm font-medium"
          >
            <Printer className="size-4" />
            Print
          </Button>
        </div>
      )}

      {/* The Printable / Capturable Compact Physical Asset Tag */}
      <div
        ref={cardRef}
        className="w-full max-w-[540px] overflow-hidden rounded-xl border border-border/80 bg-[#090d16] text-[#f8fafc] shadow-lg ring-1 ring-white/10"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-base font-black tracking-tighter">
              <span className="text-rose-500">KW</span>
              <span className="text-white">th</span>
            </span>
            <div className="h-4 w-px bg-white/20" />
            <div className="flex flex-col">
              <span className="font-mono text-xs font-bold tracking-wider text-white uppercase leading-none">
                KELLER WILLIAMS TH
              </span>
              <span className="font-mono text-[9px] font-semibold tracking-widest text-sky-400 uppercase leading-none mt-0.5">
                IT WORKSPACE ASSET
              </span>
            </div>
          </div>
        </div>

        {/* Main Sticker Content */}
        <div className="flex items-center justify-between gap-4 p-4 sm:p-5">
          {/* Left Text Block */}
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-bold tracking-wider text-white">
                {displayTag}
              </span>
              <span className="size-2 rounded-full bg-sky-400 shrink-0" />
            </div>

            <p className="truncate text-base sm:text-lg font-bold text-white tracking-tight" title={displayName}>
              {displayName}
            </p>

            <p className="font-mono text-xs sm:text-sm text-slate-400 truncate">
              S/N: {serial.trim() || "—"}
            </p>

            {locText && (
              <div className="flex items-center gap-1.5 pt-0.5 text-xs sm:text-sm font-medium text-slate-300 truncate">
                <MapPin className="size-3.5 text-sky-400 shrink-0" />
                <span className="truncate">{locText}</span>
              </div>
            )}
          </div>

          {/* Right QR Code Block */}
          <div className="asset-qr-container flex shrink-0 items-center justify-center">
            <AssetQrCode value={targetUrl} size={108} />
          </div>
        </div>
      </div>
    </div>
  );
}
