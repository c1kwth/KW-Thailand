"use client";

import { useEffect, useRef, useState } from "react";

interface AssetQrCodeProps {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
}

const C1RE_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 36" width="88" height="36"><rect width="88" height="36" rx="7" fill="#090d16" stroke="#000000" stroke-width="1.2"/><text y="18" dominant-baseline="central" text-anchor="middle" style="font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-weight:900;font-size:24px;paint-order:stroke fill;stroke:#000000;stroke-width:1.2px;stroke-linejoin:round;stroke-linecap:round;"><tspan x="17" fill="#ffffff">C</tspan><tspan x="34" fill="#ef4444">1</tspan><tspan x="54" fill="#ffffff">R</tspan><tspan x="71" fill="#ffffff">E</tspan></text></svg>`;

const C1RE_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(C1RE_SVG_STRING)}`;

export function AssetQrCode({
  value,
  size = 80,
  className,
  alt = "Asset QR Code",
}: AssetQrCodeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  // Balanced proportional padding ~6% (5px on 84px card, 3.5px on 56px thumbnail)
  const padding = Math.max(3, Math.round(size * 0.06));
  const innerQrSize = size - padding * 2;

  useEffect(() => {
    let active = true;

    async function renderQR() {
      if (typeof window === "undefined" || !containerRef.current) return;
      try {
        const { default: QRCodeStyling } = await import("qr-code-styling");
        if (!active || !containerRef.current) return;

        const qrCode = new QRCodeStyling({
          width: innerQrSize,
          height: innerQrSize,
          type: "svg",
          data: value.trim() || "C1RE-IT-ASSET",
          image: C1RE_DATA_URI,
          margin: 0,
          qrOptions: {
            errorCorrectionLevel: "H",
          },
          imageOptions: {
            hideBackgroundDots: true,
            imageSize: 0.36,
            margin: 3,
          },
          dotsOptions: {
            color: "#090d16",
            type: "rounded",
            roundSize: false,
          },
          cornersSquareOptions: {
            color: "#090d16",
            type: "extra-rounded",
          },
          cornersDotOptions: {
            color: "#090d16",
            type: "dot",
          },
          backgroundOptions: {
            color: "transparent",
          },
        });

        containerRef.current.innerHTML = "";
        qrCode.append(containerRef.current);
        if (active) setReady(true);
      } catch {
        // Fallback gracefully if library fails
      }
    }

    void renderQR();

    return () => {
      active = false;
    };
  }, [value, innerQrSize]);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-black/5 ${className ?? ""}`}
      style={{ width: size, height: size, padding }}
      role="img"
      aria-label={alt}
    >
      <div
        ref={containerRef}
        className="size-full flex items-center justify-center [&>svg]:size-full"
      />
      {ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <svg viewBox="0 0 88 36" className="w-[38%] max-w-[34px] drop-shadow-sm" xmlns="http://www.w3.org/2000/svg">
            <rect width="88" height="36" rx="7" fill="#090d16" stroke="#000000" strokeWidth="1.2" />
            <text
              y="18"
              dominantBaseline="central"
              textAnchor="middle"
              style={{
                fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                fontWeight: 900,
                fontSize: "24px",
                paintOrder: "stroke fill",
                stroke: "#000000",
                strokeWidth: "1.2px",
                strokeLinejoin: "round",
                strokeLinecap: "round",
              }}
            >
              <tspan x="17" fill="#ffffff">C</tspan>
              <tspan x="34" fill="#ef4444">1</tspan>
              <tspan x="54" fill="#ffffff">R</tspan>
              <tspan x="71" fill="#ffffff">E</tspan>
            </text>
          </svg>
        </div>
      )}
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-white text-[9px] font-mono text-slate-500 animate-pulse">
          QR
        </div>
      )}
    </div>
  );
}
