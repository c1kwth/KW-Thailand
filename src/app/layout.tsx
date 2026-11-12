// LEARN: Next.js ใช้ root layout บน server ครอบ React nodes ของแต่ละ route เพิ่มฟอนต์และ class dark แล้วให้ framework render HTML ส่ง browser ไฟล์นี้ไม่มี ThemeProvider หรือการอ่านธีม OS.
import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, Inter } from "next/font/google";
import "./globals.css";

const ibmPlexThai = IBM_Plex_Sans_Thai({
  variable: "--font-ibm-plex-thai",
  subsets: ["latin", "thai"],
  weight: ["300", "400", "500", "600", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// LEARN: metadata เป็น object ที่ Next อ่านไปสร้างข้อมูลเอกสาร ไม่ใช่ JSX หรือ HTTP Response ที่ RootLayout เรียกเอง.
export const metadata: Metadata = {
  title: "Office Workspace",
  description: "Internal company workspace for KW Agent, HR and IT Access",
};

// LEARN: Next เป็นผู้เรียก RootLayout พร้อม children ที่เป็น React nodes ของ route ผลคืนคือ JSX html/body ครอบ children และ font variables ให้ renderer/browser ไม่ใช่ string session หรือข้อมูลฐานข้อมูล.
export default function RootLayout({ children }: LayoutProps<"/">) {
  // LEARN: RootLayout ส่ง class dark จาก server ตั้งแต่ HTML แรก ทุกหน้าจึงใช้ dark tokens เดิมโดยไม่เลือกตามธีมของ OS.
  return (
    <html
      lang="th"
      className={`${ibmPlexThai.variable} ${inter.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
