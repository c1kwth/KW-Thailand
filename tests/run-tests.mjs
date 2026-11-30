// LEARN: script ที่ package command เรียกใน Node นี้ compile tests เป็น .test-build แล้วเปิด child Node test runner ส่ง exit code กลับ process ผู้เรียกและล้างเฉพาะ generated output ไม่ใช่โค้ดที่ browser/server ของแอปนำไปรัน.
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

// LEARN: top-level ด้านล่างส่ง args เป็น string[] ของ tsc หรือ --test เข้า run ซึ่ง spawnSync ด้วย Node executable เดียวกับ process นี้และ inherit stdio ให้ผู้เรียกเห็น output คืน numeric exit code หรือ throw เมื่อเริ่ม child ไม่ได้.
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

try {
  // LEARN: แปลง TypeScript เป็น JavaScript ก่อนให้ Node รัน tests ถ้า compile ล้มเหลวจะไม่รันทดสอบและส่งรหัสล้มเหลวออกไป.
  const compileStatus = run(["node_modules/typescript/bin/tsc", "-p", "tsconfig.test.json"]);
  // LEARN: compileStatus จาก child tsc เป็น 0 จึงเรียก child test runner ด้วยไฟล์ JS ที่สร้างไว้ มิฉะนั้นใช้ compileStatus เดิม ตั้ง process.exitCode ให้ shell/package command รับผล ไม่ใช่ HTTP status.
  process.exitCode = compileStatus === 0
    ? run(["--test", ".test-build/tests/users.test.js", ".test-build/tests/users-csv.test.js", ".test-build/tests/remembered-email.test.js", ".test-build/tests/asset-preview.test.js", ".test-build/tests/it-domain.test.js", ".test-build/tests/it-image-store.test.js", ".test-build/tests/it-http.test.js"])
    : compileStatus;
} finally {
  // LEARN: finally ทำความสะอาดเฉพาะโฟลเดอร์ผล compile .test-build แม้ขั้นก่อนหน้าล้มเหลว ไม่ได้ลบ source ของโครงการ.
  // LEARN: rmSync รับ path คงที่ .test-build เพื่อเอา artifacts ของ compiler ออกหลัง try ไม่ว่าผล compile/test เป็นอะไร ไม่ใช่ cleanup ข้อมูลแอป ฐานข้อมูล หรือไฟล์ผู้ใช้.
  rmSync(".test-build", { recursive: true, force: true });
}
