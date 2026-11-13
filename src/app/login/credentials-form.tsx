"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readRememberedEmail, saveRememberedEmail } from "./remembered-email";

// LEARN: src/app/login/page.tsx ส่ง signInWithCredentials จาก actions.ts เป็น prop ให้ CredentialsForm. ไฟล์ Client Component นี้จัด state/event ใน browser แล้วให้ form action ส่ง email/password กลับไปทำงานบน server.
// LEARN: remembered-email.ts รับเฉพาะ storage กับอีเมลเพื่อจำค่าในเครื่อง. เส้นทางนี้ไม่สร้าง cookie/session และไม่ส่งรหัสผ่านไป localStorage.
const preferenceChanged = "workspace-remembered-email-change";

// LEARN: getSnapshot และ updatePreference เรียก browserStorage โดยไม่ส่ง argument. คืน window.localStorage ให้ helper หรือ null ถ้า browser ปฏิเสธการเข้าถึง ไม่ปล่อย exception มาหยุดฟอร์ม.
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// LEARN: useSyncExternalStore เรียก subscribe พร้อม callback onChange ของ React. event ทั้งสองเพียงบอก React ให้อ่าน getSnapshot ใหม่ ไม่ได้นำ email จาก event มาใช้โดยตรง.
// LEARN: ฟังก์ชันที่ return เป็น cleanup ให้ React เรียกตอนเลิกติดตามหรือถอด component เพื่อถอน listener เดิม ไม่ใช่ผล login.
function subscribe(onChange: () => void) {
  // LEARN: storage แจ้งการเปลี่ยนจากแท็บอื่น ส่วน preferenceChanged แจ้งแท็บปัจจุบัน เพราะ storage ไม่ส่งกลับแท็บที่เขียนเอง.
  window.addEventListener("storage", onChange);
  window.addEventListener(preferenceChanged, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(preferenceChanged, onChange);
  };
}

// LEARN: React เรียก getSnapshot ฝั่ง browser. browserStorage -> readRememberedEmail -> string ที่ตรวจแล้ว, "" เมื่อไม่มีอีเมลที่ใช้ได้ หรือ null เมื่อ storage ใช้งานไม่ได้ -> savedEmail ใน CredentialsForm.
function getSnapshot() {
  return readRememberedEmail(browserStorage());
}

// LEARN: React เรียก getServerSnapshot ระหว่าง server render/เริ่ม hydration โดยไม่แตะ window. คืน "" เป็นค่าเริ่มต้น แล้ว browser จึงอ่าน storage ผ่าน getSnapshot ภายหลัง.
function getServerSnapshot() {
  return "";
}

// LEARN: LoginPage เรียก <CredentialsForm signInAction={signInWithCredentials} />. prop เป็นฟังก์ชัน (FormData) => Promise<void> ไม่ใช่ email/password และ type นี้อธิบายสัญญา ไม่ได้ส่ง request เอง.
// LEARN: ผลของ CredentialsForm คือ JSX ให้ React render. action={signInAction} เป็นช่องทางที่ Next ใช้เรียก Server Action ส่วน state/ref ต่อไปนี้อยู่ใน UI และไม่ยืนยันตัวตน.
export function CredentialsForm({
  signInAction,
}: {
  signInAction: (formData: FormData) => Promise<void>;
}) {
  // LEARN: useSyncExternalStore เชื่อม storage กับ React โดย snapshot เป็น string/null ที่คงค่าเมื่อข้อมูลไม่เปลี่ยน และฝั่ง server ใช้ "" โดยไม่อ่าน window.
  const savedEmail = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const emailInput = useRef<HTMLInputElement>(null);
  // LEARN: emailDraft/rememberDraft เริ่ม undefined หมายถึงยังไม่แก้ จึงใช้ savedEmail เป็น fallback. ?? ยอมรับ draft ที่เป็น "" หรือ false เพื่อไม่ดึงค่าที่จำไว้กลับมาทับความตั้งใจผู้ใช้.
  const [emailDraft, setEmailDraft] = useState<string>();
  const [rememberDraft, setRememberDraft] = useState<boolean>();
  const [showPassword, setShowPassword] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const remember = rememberDraft ?? Boolean(savedEmail);

  // LEARN: onSubmit ส่ง email จาก FormData กับ remember และ checkbox ส่ง ""/false มาให้ updatePreference. unknown บังคับให้ helper ตรวจค่าอีกครั้งก่อนบันทึก.
  // LEARN: saveRememberedEmail คืน status ให้ตั้ง storageFailed และ dispatch preferenceChanged ให้ผู้ฟังแท็บนี้อ่าน snapshot ใหม่. ฟังก์ชันนี้คืน void ไม่เรียก signIn และไม่ทราบผล authentication.
  function updatePreference(email: unknown, optedIn: boolean) {
    const result = saveRememberedEmail(browserStorage(), email, optedIn);
    setStorageFailed(result === "unavailable");
    window.dispatchEvent(new Event(preferenceChanged));
  }

  return (
    <form
      action={signInAction}
      onSubmit={(event) => {
        // LEARN: browser เรียก handler นี้เมื่อ submit form. new FormData(event.currentTarget) อ่านชื่อช่องจาก DOM รวม autofill แต่ที่นี่หยิบเฉพาะ email ให้ updatePreference ก่อนทราบผล signIn.
        // LEARN: ไม่มี preventDefault จึงไม่ได้แทนที่ action={signInAction}. Next ยังส่ง FormData ที่มี name="email" และ name="password" ไป signInWithCredentials ใน actions.ts ตามปกติ.
        // LEARN: อ่าน FormData จากช่องจริงเพื่อรองรับ autofill แล้วจำอีเมลก่อนทราบผล login การจำอีเมลจึงไม่ใช่หลักฐานว่าเข้าสู่ระบบแล้ว.
        const email = new FormData(event.currentTarget).get("email");
        updatePreference(email, remember);
      }}
      className="space-y-4"
    >
      <div className="space-y-2">
        <Label htmlFor="email">อีเมลบริษัท</Label>
        {/* LEARN: emailDraft ?? savedEmail ให้ค่าที่ผู้ใช้แก้มีลำดับก่อน รวมถึง "" ที่ตั้งใจล้าง ต่างจาก || ที่จะนำอีเมลเก่ากลับมา. */}
        {/* LEARN: onChange ของ Input รับ event จากการแก้อีเมลใน browser แล้วส่ง currentTarget.value ซึ่งเป็น string เข้า setEmailDraft. render รอบถัดไปใช้ draft นี้เป็น value โดยยังไม่บันทึก storage หรือส่ง server. */}
        <Input
          ref={emailInput}
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={320}
          placeholder="name@company.com"
          value={emailDraft ?? savedEmail ?? ""}
          onChange={(event) => setEmailDraft(event.currentTarget.value)}
          className="h-11 bg-card px-3"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">รหัสผ่าน</Label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            maxLength={1024}
            className="h-11 bg-card pl-3 pr-12"
          />
          {/* LEARN: showPassword เก็บเพียงสถานะแสดง/ซ่อน ไม่เก็บรหัสผ่าน ปุ่ม type="button" จึงไม่ส่งฟอร์มเมื่อกดดูรหัสผ่าน. */}
          {/* LEARN: ช่อง password ไม่มี value/onChange ของ React จึงให้ DOM ถือค่าที่พิมพ์และรวมใน FormData ตอนส่งฟอร์ม ไม่สร้าง password state ใน component. */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
            aria-pressed={showPassword}
            aria-controls="password"
            onClick={() => {
              // LEARN: browser เรียกเมื่อกดปุ่มตา. อ่าน emailInput.current จาก DOM ใส่ draft เพื่อรักษาค่าที่ browser autofill ไว้ก่อน render ใหม่ แล้วส่ง updater ให้ React กลับค่า shown เดิมเป็น !shown เพื่อเปลี่ยน type ของช่อง password เท่านั้น.
              setEmailDraft(emailInput.current?.value ?? "");
              setShowPassword((shown) => !shown);
            }}
            className="absolute top-0.5 right-0.5 size-10 text-muted-foreground"
          >
            {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
      </div>

      <div>
        <Label htmlFor="remember-account" className="min-h-10 cursor-pointer gap-3">
          <input
            id="remember-account"
            type="checkbox"
            checked={remember}
            aria-describedby="remember-account-hint"
            onChange={(event) => {
              // LEARN: browser ส่ง checked ใหม่ของ checkbox มาให้ handler. จับอีเมลปัจจุบันจาก ref ไว้ก่อน แล้วตั้ง rememberDraft ให้ UI ไม่ย้อนใช้ savedEmail.
              // LEARN: เมื่อเอาติ๊กออก updatePreference("", false) ลบค่าทันที. เมื่อติ๊กเข้าเพียงเปลี่ยน state ยังไม่เขียน storage จน onSubmit เรียก updatePreference ไม่ใช่การเปิด session แบบ remember-me.
              setEmailDraft(emailInput.current?.value ?? "");
              setRememberDraft(event.currentTarget.checked);
              if (!event.currentTarget.checked) updatePreference("", false);
            }}
            className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
          />
          จดจำบัญชีในเครื่องนี้
        </Label>
        <p id="remember-account-hint" className="text-xs leading-5 text-muted-foreground">
          จำเฉพาะอีเมล ไม่บันทึกรหัสผ่าน
          <br />
          ไม่ควรใช้บนเครื่องที่ใช้ร่วมกับผู้อื่น
        </p>
        {savedEmail === null || storageFailed ? (
          <p role="status" className="mt-2 text-xs leading-5 text-muted-foreground">
            เบราว์เซอร์ไม่อนุญาตให้จัดการอีเมลที่จำไว้ หากเคยบันทึกไว้ให้ล้างข้อมูลเว็บไซต์
            ยังเข้าสู่ระบบได้ตามปกติ
          </p>
        ) : null}
      </div>

      <Button type="submit" className="h-11 w-full gap-2">
        เข้าสู่ระบบ
        <ArrowRight aria-hidden="true" className="size-4" />
      </Button>
    </form>
  );
}
