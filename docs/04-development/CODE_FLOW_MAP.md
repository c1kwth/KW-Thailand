# แผนที่รับข้อมูลและส่งต่อของโค้ดปัจจุบัน

เอกสารนี้ใช้คู่กับคอมเมนต์ `LEARN:` ในโค้ด อธิบายของที่มีจริง ไม่ใช่แผนฟีเจอร์ในอนาคต ตัวอย่างอีเมลทั้งหมดเป็นข้อมูลสมมติ ไม่มีรหัสผ่านจริง

## 1. วิธีตามโค้ดโดยไม่หลง

เริ่มจาก URL หรือปุ่มที่ผู้ใช้กด แล้วตามชื่อฟังก์ชันใน `import` ไปยังไฟล์เจ้าของฟังก์ชัน ในโปรเจกต์นี้ `@/` ชี้ไป `src/` ตาม `tsconfig.json`

คำว่า “ส่งออก” มีหลายความหมาย ต้องแยกให้ออก:

| รูปแบบ | หมายถึงอะไร | ใครได้รับ |
| --- | --- | --- |
| `export` | เปิดชื่อให้ไฟล์อื่น import ได้ ไม่ได้ส่ง HTTP เอง | ไฟล์ที่ import ชื่อนั้น |
| `return object` | คืนข้อมูลให้ผู้เรียกฟังก์ชัน | ฟังก์ชันที่เรียกและ await |
| `return JSX` | คืนโครงสร้างหน้าจอให้ React/Next.js render | Framework แล้วจึงเป็นหน้าจอใน browser |
| `Response.json(...)` | สร้าง HTTP response พร้อม JSON | โปรแกรมหรือ browser ที่เรียก endpoint |
| `redirect(...)` | เปลี่ยนเส้นทางด้วย control flow ของ Next.js ไม่ใช่ข้อมูล return ปกติ | Framework และ browser |
| ส่งฟังก์ชันผ่าน prop | ส่งตัวอ้างอิงฟังก์ชันให้ component ใช้ ไม่ใช่เรียกทันที | Component ที่รับ prop |
| `localStorage.setItem(...)` | เก็บ string ใน browser ของ origin นี้ | การอ่านครั้งถัดไปใน browser ไม่ใช่ MySQL |
| TypeScript `type` | อธิบายรูปข้อมูลตอนพัฒนา ไม่สร้างตารางหรือกรองข้อมูลตอนรัน | Type checker และผู้อ่านโค้ด |

ชื่อ `user` ก็มีสองบริบท: **actor** คือผู้ที่กำลังขอใช้งาน ส่วน **directory item** คือบัญชีหนึ่งรายการในตารางรายชื่อ บัญชีผู้ขอต้อง ACTIVE แต่รายการในตารางอาจเป็น PENDING หรือ DISABLED ได้

## 2. เปิดหน้า Login

```text
Browser เปิด GET /login
  -> Next.js ใช้ src/app/layout.tsx ครอบ page ด้วย children
  -> Next.js เรียก LoginPage ใน src/app/login/page.tsx
  -> page อ่าน googleSignInEnabled และ Server Actions จากไฟล์ฝั่ง server
  -> page ส่ง signInWithCredentials เป็น prop signInAction ให้ CredentialsForm
  -> React/Next.js ส่งหน้าจอและส่วน client ที่จำเป็นให้ browser
```

- [RootLayout](../../src/app/layout.tsx) รับ `children` จาก Next.js แล้วคืน JSX ที่มีฟอนต์, global CSS และ class `dark` ครอบทุกหน้า ไม่รับอีเมลหรือรหัสผ่าน
- [LoginPage](../../src/app/login/page.tsx) ไม่รับ props ของข้อมูลบัญชี หน้าที่คือประกอบ Card, Google form, LoginError และ CredentialsForm
- `googleSignInEnabled` เป็น boolean จาก [src/auth.ts](../../src/auth.ts) ใช้เปิด/ปิดปุ่ม ไม่ใช่ Google client secret
- `signInAction` เป็นตัวอ้างอิง Server Action ไม่ใช่รหัสผ่านที่ฝังใน client props
- `GoogleMark()` คืน SVG ให้ปุ่มใช้ ไม่มีการเรียก Google หรือรับข้อมูลบัญชี

## 3. กดเข้าสู่ระบบด้วยอีเมล

```text
ผู้ใช้กรอก email/password ใน CredentialsForm บน browser
  -> onSubmit อ่าน email จาก FormData เพื่อจัดการ preference ใน browser
  -> form action={signInAction} ให้ Next.js ส่ง FormData ไป Server Action
  -> signInWithCredentials ใน src/app/login/actions.ts
  -> credentialsSchema ตรวจข้อมูลและ normalize email
  -> signIn("credentials", ...) จาก src/auth.ts
  -> Auth.js เรียก authorizeCredentials ใน src/lib/auth/credentials.ts
  -> ตรวจ throttle -> อ่านบัญชีจาก MySQL -> bcrypt.compare บน server
  -> คืน { id, email, name } หรือ null ให้ Auth.js
  -> callback signIn ใน src/auth.ts ตรวจ eligibility อีกครั้ง
  -> เมื่อสำเร็จ Auth.js จัดการ JWT session cookie และไป /dashboard
```

`onSubmit` ฝั่ง client ไม่ได้ใช้แทนการตรวจรหัสผ่าน มันจัดการเพียงการจำอีเมล ส่วน `action` ยังส่งข้อมูลไปตรวจบน server ตามเดิม การจำอีเมลเกิดตอนส่งฟอร์ม ไม่ได้ยืนยันว่าล็อกอินสำเร็จ

### สัญญาของแต่ละฟังก์ชันฝั่ง server

| ฟังก์ชัน/ค่า | ผู้เรียกและข้อมูลเข้า | ประมวลผล/ส่งต่อ | ผลกลับและปลายทาง |
| --- | --- | --- | --- |
| `signInWithCredentials(formData)` | Next.js เรียกจาก credentials form; รับ `email`/`password` เป็นข้อมูลที่ยังไม่เชื่อถือ | ใช้ `credentialsSchema` และข้อจำกัด 72 bytes ของ bcrypt แล้วส่งให้ `signIn` | สำเร็จไป Dashboard; AuthError ไป `/login?error=credentials`; error อื่นโยนต่อ |
| `credentialsSchema` | Action และ authorizer ใช้ร่วมกัน | ตรวจรูปแบบและ normalize email | ผล safeParse ให้ผู้เรียกตัดสินใจ; type อย่างเดียวไม่แทน validation นี้ |
| `getThrottleKey(email)` | `authorizeCredentials` ส่งอีเมลที่ normalize แล้ว | HMAC ด้วย AUTH_SECRET บน server | hex key ไป `isThrottled`/`recordFailedAttempt`; ไม่ใช่ password hash |
| `isThrottled(emailHash, now)` | Authorizer ส่ง key และเวลาปัจจุบัน | อ่านตาราง throttle และอาจล้างรายการที่หมดช่วง | boolean กลับ authorizer เพื่อหยุดหรือทำต่อ |
| `recordFailedAttempt(emailHash, now)` | Authorizer เรียกหลังข้อมูลบัญชี/รหัสผ่านไม่ผ่าน | Transaction สร้าง/เพิ่มจำนวนครั้ง และตั้ง lockedUntil ตามกติกาเดิม | Promise ไม่มีข้อมูลบัญชีให้ browser; side effect อยู่ใน MySQL |
| `authorizeCredentials(credentials)` | Credentials provider ใน `src/auth.ts` รับข้อมูลจาก Auth.js | ตรวจ input/throttle, อ่าน `prisma.user`, เทียบ bcrypt, ตรวจ ACTIVE | คืน identity `{id,email,name}` ให้ Auth.js หรือ `null`; ไม่คืน passwordHash |
| `callbacks.signIn({user,account,profile})` | Auth.js เรียกในวงจร sign-in | ตรวจบัญชีจริงใน MySQL และเงื่อนไขตาม provider | boolean กลับ Auth.js; ไม่ใช่ HTTP response ที่ส่งเอง |
| `callbacks.session({session,token})` | Auth.js เรียกตอนจัดรูป session สำหรับผู้ใช้งาน session | ใส่ `token.sub` ลง `session.user.id` | session กลับ Auth.js ให้ `auth()`/session endpoint ใช้ |

ค่ารหัสผ่านอยู่ใน form submission และการตรวจบน server ตามความจำเป็น ไม่ถูกนำไปเก็บใน React state หรือ preference ส่วน `type="password"` ซ่อนเพียงการแสดงผล ไม่ใช่การเข้ารหัสแทน HTTPS

ถ้าไม่พบบัญชีหรือไม่มี hash โค้ดใช้ dummy bcrypt hash เพื่อหลีกเลี่ยงเส้นทางที่ข้ามการเทียบ hash อย่างง่าย dummy นี้ไม่ใช่บัญชีหรือรหัสผ่านสำรองสำหรับเข้าสู่ระบบ

### ข้อผิดพลาดกลับมาหน้า Login อย่างไร

```text
Action เปลี่ยนเส้นทางไป /login?error=credentials
  -> LoginError ใน src/app/login/login-error.tsx อ่าน query ด้วย useSearchParams
  -> เลือกข้อความจาก errorMessages ที่กำหนดไว้
  -> คืน JSX ของ alert หรือ null ให้ LoginPage
```

ข้อความ credentials เป็นข้อความรวม จึงไม่ใช่หลักฐานว่ารหัสผ่านผิดเสมอไป ต้องดู server log ประกอบ ไม่ควรส่ง exception/SQL จาก server มาแสดงตรง ๆ

## 4. Google, Auth API และการออกจากระบบ

```text
Google form ใน LoginPage
  -> signInWithGoogle() ใน actions.ts
  -> signIn("google", ...) จาก src/auth.ts
  -> Auth.js จัดการ OAuth กับ Google
  -> Google callback กลับ /api/auth/callback/google
  -> src/app/api/auth/[...nextauth]/route.ts ส่งต่อให้ handlers ของ Auth.js
  -> ตรวจ verified email และ provider account ที่ผูกกับบัญชีไว้แล้ว
```

[Auth route](../../src/app/api/auth/%5B...nextauth%5D/route.ts) รับ HTTP GET/POST จาก browser/provider แล้วคืน response ของไลบรารี ส่วน [src/auth.ts](../../src/auth.ts) คือจุดตั้งค่าและ export ฟังก์ชัน ไม่ใช่ endpoint เอง

- `handlers` ถูกใช้โดย auth route
- `auth` ถูกใช้โดย current-user helper และ action ออกจากระบบ
- `signIn`/`signOut` ถูกใช้โดย login actions
- Login ผ่าน Server Action ไม่จำเป็นต้องยิง HTTP ผ่าน auth route ทุกครั้ง แต่ API ของ Auth.js ยังมีไว้รับ protocol requests เช่น session และ OAuth callback
- Google ไม่สร้างหรือผูกบัญชีใหม่ด้วยอีเมลตรงกันอย่างเดียว ระบบต้องมี approved account และ provider link ตามกติกาเดิม

การออกจากระบบ:

```text
form ใน footer ของ WorkspaceShell
  -> signOutOfWorkspace() ใน actions.ts
  -> auth() อ่าน session; ไม่มี id ไป Login
  -> signOut() ของ Auth.js จัดการ session cookie แล้วไป Login
```

การ sign out ไม่ใช่การลบบัญชีใน MySQL และไม่ได้ลบอีเมลที่ผู้ใช้เลือกจำใน browser

## 5. ปุ่มตาและการจำอีเมลอยู่ใน browser

[CredentialsForm](../../src/app/login/credentials-form.tsx) รับเพียง `signInAction` จาก LoginPage คืน JSX ของฟอร์มให้ React และมีเส้นทางภายในดังนี้

| จุดทำงาน | รับจากไหน | ส่งไปไหน/คืนอะไร |
| --- | --- | --- |
| `browserStorage()` | ใช้เมื่อ snapshot หรือ preference handler ต้องเข้าถึง browser storage | คืน localStorage object หรือ null ให้ helper; ไม่ทำงานอ่าน window ใน server snapshot |
| `subscribe(onChange)` | `useSyncExternalStore` ส่ง callback มาให้ | ผูก storage/custom event; คืนฟังก์ชันถอด listener ให้ React |
| `getSnapshot()` | React เรียกเพื่ออ่านสถานะภายนอก | ส่ง storage ให้ `readRememberedEmail`; คืน string/null ให้ hook |
| `getServerSnapshot()` | React ใช้ฝั่ง server/เริ่ม hydration | คืน string ว่าง ไม่อ่าน localStorage |
| `updatePreference(email,optedIn)` | Submit/checkbox handler ส่งค่าเข้ามา | เรียก `saveRememberedEmail`, อัปเดตคำเตือน และส่ง custom event ให้ snapshot อ่านใหม่ |
| Email `onChange` | event จาก input ที่ผู้ใช้แก้ | เก็บ emailDraft ให้ value ของช่องอีเมล ไม่ส่ง server ทันที |
| Eye `onClick` | event จากปุ่มตา | เก็บค่าช่องอีเมลปัจจุบันไว้และสลับ showPassword; React เปลี่ยนชนิด input ไม่ส่งฟอร์ม |
| Checkbox `onChange` | event จาก checkbox | เก็บ opt-in; ถ้าเอาออกเรียก helper ลบ preference แต่รักษาค่าอีเมลปัจจุบันไว้ |
| Form `onSubmit` | event จากการส่งฟอร์มที่ผ่าน native validation | อ่าน email จริงเพื่อรองรับ autofill แล้วจัดการ preference; ไม่แทนที่ Server Action |

### ความหมายของ state และค่าที่อ่าน

- `savedEmail`: string อีเมลที่ถูกต้อง, `""` เมื่อไม่มีค่าที่ใช้ได้, หรือ `null` เมื่อ storage ใช้ไม่ได้
- `emailDraft`: `undefined` หมายถึงยังไม่แก้; string รวมทั้ง `""` คือค่าที่ผู้ใช้ตั้งใจกรอก/ล้าง
- `rememberDraft`: `undefined` ใช้สถานะจากอีเมลที่เคยจำ; boolean คือสิ่งที่ผู้ใช้เพิ่งเลือก
- `showPassword`: boolean สำหรับการมองเห็น ไม่ใช่ตัวรหัสผ่าน
- `storageFailed`: boolean สำหรับข้อความแจ้งปัญหา ไม่ใช่ผลการตรวจรหัสผ่าน
- `emailInput`: ref ไปยัง DOM input เพื่ออ่านค่าปัจจุบัน ไม่ใช่การอ่านฐานข้อมูล

`emailDraft ?? savedEmail ?? ""` ให้ค่าที่แก้เองมีลำดับก่อน แม้ค่าที่แก้เป็น string ว่าง ต่างจาก `||` ซึ่งอาจเติมอีเมลเก่ากลับมาเมื่อผู้ใช้พยายามล้างช่อง

### Helper จำอีเมล

[remembered-email.ts](../../src/app/login/remembered-email.ts) รับ storage object จาก CredentialsForm ไม่เรียก API หรือ MySQL

```text
getSnapshot -> readRememberedEmail(storage) -> string/null -> savedEmail -> email input/checkbox
submit/opt-out -> saveRememberedEmail(storage,email,remember)
  -> saved / removed / invalid / unavailable
  -> updatePreference -> UI warning/event
```

ค่าผลลัพธ์เหล่านี้ไม่ใช่ HTTP status และไม่ใช่สถานะล็อกอิน การจำอีเมลใช้ key `office-workspace.remembered-email` เพียงรายการเดียว ไม่เก็บ password/session/token

## 6. เปิด Dashboard และอ่าน actor ปัจจุบัน

```text
GET /dashboard -> DashboardPage -> Suspense -> DashboardContent
  -> connection() รอ request จริง
  -> requireActiveUser() จาก src/lib/auth/current-user.ts
     -> getCurrentActiveUser()
        -> auth() จาก src/auth.ts อ่าน session
        -> session.user.id ใช้ค้นหา prisma.user ใน MySQL
        -> คืน {id,name,email,role,status} เมื่อ ACTIVE หรือ null
     -> null เปลี่ยนเส้นทางไป Login; มีบัญชีคืนให้ DashboardContent
  -> WorkspaceShell รับ actor และ children ของ Dashboard
  -> React/Next.js render หน้าจอให้ browser
```

[current-user.ts](../../src/lib/auth/current-user.ts) ไม่อ่าน role ที่ browser ส่งใน header และไม่ใช้ role เก่าจาก JWT เป็นอำนาจตัดสินปัจจุบัน `cache()` ของ React ช่วย reuse ในบริบท render ที่รองรับ ไม่ใช่ cache ผู้ใช้ร่วมกันทั้งระบบ

[prisma.ts](../../src/lib/prisma.ts) ส่งออก PrismaClient object ให้ auth helpers และ repository ใช้ เรียกผ่าน model `user` ที่ schema map ไป `identity_users` ไม่ใช่ legacy table `users` โดย connection ใช้ DATABASE_URL ฝั่ง server การเก็บ client ใน global ตอนพัฒนาเป็นการ reuse connection client ไม่ใช่ cache บัญชีผู้ใช้

[WorkspaceShell](../../src/components/layout/workspace-shell.tsx) รับ `user` ที่เป็น actor, `activeSection` และ `children` จาก Dashboard/Users page แล้วคืน JSX ของ Sidebar/Header/เนื้อหา `canReadUsers(user)` ใช้เลือกเมนูที่แสดงเท่านั้น ไม่ทำแทน guard ของหน้า/API และไม่ query MySQL ใน Shell

## 7. อ่านรายชื่อมีสองทางเข้า แต่ใช้ service เดียว

### ทางหน้าจอ

```text
GET /dashboard/users?q=an&page=2&pageSize=20
  -> UsersPage รับ searchParams เป็น Promise จาก Next.js
  -> UsersContent ตรวจบัญชีและสิทธิ์
  -> แปลง searchParams เป็น URLSearchParams โดยรักษาค่าซ้ำไว้
  -> listUsers(params) จาก users-server.ts
  -> UserListResult กลับมาในตัวแปร result
  -> result.items ไป Table; total/page/pageSize ไป pagination
```

### ทาง API

```text
GET /api/users?q=an&page=2&pageSize=20
  -> GET(request) ใน src/app/api/users/route.ts
  -> connection() -> getUsers(request) จาก users-server.ts
  -> controller ใน users-http.ts อ่าน URLSearchParams จาก request.url
  -> listUsers(params) service เดียวกับหน้าจอ
  -> controller สร้าง Response.json ให้ HTTP caller
```

หน้า server ไม่จำเป็นต้อง fetch API ของตัวเอง Browser ส่งฟอร์มค้นหาแบบ GET กลับ `/dashboard/users` ส่วน API เป็นอีกช่องทางสำหรับผู้เรียก HTTP และต้องตรวจสิทธิ์เองเช่นกัน

### รูปข้อมูลระหว่างชั้น

| ชื่อ | มาจากไหน | มีอะไร | ใครใช้ต่อ |
| --- | --- | --- | --- |
| `URLSearchParams` | URL ของ API หรือ searchParams ของ Page | q/page/pageSize ยังเป็นข้อความและอาจซ้ำ | service/parser |
| `UserListQuery` | `parseUserListQuery()` หลัง Zod ผ่าน | `{q:string,page:number,pageSize:number}` | repository.list |
| ผล repository | Prisma query/count | `{items,total}` | service |
| `UserListItem` | service เลือกฟิลด์ส่งออก | id/name/email/role/status | Table หรือ JSON item |
| `UserListResult` | service รวมผลกับ query ที่ตรวจแล้ว | `{items,page,pageSize,total}` | Page หรือ controller |
| `UserDirectoryError` | parser/service สร้างเมื่อผิดกติกา | code/status/message/fields | Page แสดงผล/redirect หรือ controller แปลง HTTP |
| `UserDirectoryDiagnostic` | controller สร้างเมื่อเกิด unexpected error | timestamp/severity/operation/requestId/code | logger ที่ users-server ผูกไว้ ไม่ใช่ audit table |

### ไฟล์เชื่อม dependency ไม่ใช่คำขอรอบใหม่

[users-server.ts](../../src/modules/identity/users-server.ts) ประกอบของจริงตอนโหลด module:

```text
createUserDirectory({ getCurrentActiveUser, repository }) -> ฟังก์ชัน listUsers
createUsersGetController(listUsers, logger) -> ฟังก์ชัน getUsers
```

สอง factory นี้คืนฟังก์ชัน ไม่ได้อ่านรายชื่อทันที บัญชีและ query จะถูกอ่านเมื่อ Page/API เรียกฟังก์ชันที่สร้างแล้ว Tests เปลี่ยน dependency เป็นของจำลองได้โดยไม่ต้องเปลี่ยน service

### ภายใน service

[users.ts](../../src/modules/identity/users.ts):

1. `listUsers(params)` รับ URLSearchParams จาก Page/controller
2. เรียก dependency `getCurrentActiveUser()` เพื่อรับ actor ปัจจุบัน
3. ไม่มี actor/ไม่ ACTIVE โยน `UNAUTHENTICATED`; ไม่ SUPER_ADMIN โยน `FORBIDDEN`
4. `parseUserListQuery(params)` ตรวจค่าซ้ำ/ชื่อที่ไม่รองรับและใช้ Zod แปลงตัวเลข
5. `pageNumber(max,fallback)` เป็นตัวสร้าง schema ให้ page/pageSize ไม่ใช่ฟังก์ชันเปลี่ยนหน้าใน browser
6. ส่ง `UserListQuery` ไป `repository.list(query)` และรอ `{items,total}`
7. ประกอบเฉพาะฟิลด์ที่อนุญาต แล้วคืน `UserListResult` ให้ผู้เรียกเดิม

`canReadUsers(actor)` คืน boolean ให้ service, Users page และ Shell ส่วน `UserDirectoryDependencies` เป็น type ของฟังก์ชัน/อ็อบเจ็กต์ที่จะนำมาประกอบ ไม่ใช่ข้อมูลจาก browser

### Repository และ controller

[users-repository.ts](../../src/modules/identity/users-repository.ts) รับ query ที่ตรวจแล้วจาก service สร้าง Prisma filter จาก q แล้วส่ง count/findMany ผ่าน [PrismaClient](../../src/lib/prisma.ts) ไป MySQL ค่า `skip=(page-1)*pageSize` และ `take=pageSize` ใช้แบ่งหน้า ผล count/rows กลับ service ภายใน RepeatableRead snapshot ของคำขอนั้น

[users-http.ts](../../src/modules/identity/users-http.ts) รับผล service แล้วคืน `Response` ให้ route/HTTP caller สำเร็จใช้ 200; domain error ใช้ status ของ error; unexpected error ใช้ 500 และข้อความปลอดภัย ทุก JSON response มี private/no-store และ request ID ไม่ส่ง raw exception หรือ token

## 8. ปุ่มและสถานะของหน้ารายชื่อ

- [page.tsx](../../src/app/dashboard/users/page.tsx): `pageHref(page)` รับเลขหน้าใหม่ พร้อม q/pageSize ของหน้าปัจจุบัน คืน URL ให้ Link ไม่เรียกฐานข้อมูลเอง เมื่อกด Link จึงเกิด request ใหม่
- ฟอร์มค้นหาใส่ `page=1` ใน hidden field เพื่อเริ่มคำค้นใหม่จากหน้าแรก รายการ `result.items.map(...)` เปลี่ยน DTO เป็นเซลล์ตาราง ไม่เปลี่ยน role/status ใน MySQL
- ผู้ไม่มี session ถูก redirect ไป Login ส่วน USER ที่ยัง ACTIVE ได้หน้าปฏิเสธโดยไม่มีรายชื่อ API ของกรณีเดียวกันใช้ 401/403 ตามลำดับ
- [loading.tsx](../../src/app/dashboard/users/loading.tsx): Framework/Suspense เรียกเพื่อแสดงสถานะรอ ไม่มีข้อมูลบัญชีเข้าและไม่ตรวจสิทธิ์
- [error.tsx](../../src/app/dashboard/users/error.tsx): Next.js ให้ callback `reset`; ปุ่มลองใหม่เรียก callback นี้เพื่อพยายาม render ใหม่ ไม่รีเซ็ตรหัสผ่านหรือฐานข้อมูล
- Domain error ถูก Page แปลงเป็นข้อความหรือ redirect ส่วน error boundary รองรับข้อผิดพลาดที่หลุดออกจากส่วน render ไม่ใช่การรับประกันว่าจะกู้คืนทุกสาเหตุได้

## 9. Tests รับข้อมูลจากไหนและส่งอะไรกลับ

| ไฟล์/ฟังก์ชัน | ข้อมูลเข้าและการทำงาน | ผลออกไปไหน |
| --- | --- | --- |
| [users.test.ts](../../tests/users.test.ts) `fixture(actor)` | actor สมมติ -> สร้าง service/controller จริง แต่ใช้ repository ปลอม | คืน request helper, queries/logs และตัวเปลี่ยน actor ให้แต่ละ test |
| fixture `request(query,headers)` | query/header สมมติ -> native Request -> controller -> service -> fake repo | คืน Response และ JSON body ให้ assert; ไม่มี MySQL จริง |
| `setActor`/`fail` | ค่าที่ test กำหนด | เปลี่ยนตัวแปรภายใน fixture ไม่แก้บัญชีหรือฐานข้อมูลจริง |
| [remembered-email.test.ts](../../tests/remembered-email.test.ts) `storageFixture(initial)` | string สมมติ -> Map และ get/set/remove interface | ส่ง storage จำลองให้ helper แล้ว assert ค่า/ผลลัพธ์ |
| [run-tests.mjs](../../tests/run-tests.mjs) `run(args)` | รายการ arguments -> child Node process สำหรับ compile หรือ test | คืน exit code ให้ runner แล้วส่งต่อเป็น process.exitCode |

Node test runner เรียก callback ของแต่ละ `test(...)` เมื่อรัน suite ส่วน loop ในไฟล์มีไว้ลงทะเบียนหลายกรณี ไม่ใช่สร้างคำขอจากผู้ใช้จริง การใส่ฟิลด์ hash/token ปลอมใน fixture มีไว้พิสูจน์ว่า service ตัดฟิลด์ส่วนเกินออก

- `test(name, callback)` ลงทะเบียนกรณีทดสอบ แล้ว Node เป็นผู้เรียก callback ไม่ใช่ browser
- `assert.equal(actual, expected)` เปรียบเทียบค่าที่ได้กับค่าที่คาด; ไม่ตรงจะทำให้ test ล้มเหลว
- `assert.deepEqual(actual, expected)` เปรียบเทียบโครงสร้างและค่าภายใน object/array ไม่ได้ใช้ส่งข้อมูลไปชั้นถัดไป
- `fixture` หมายถึงชุดข้อมูลและเครื่องมือเตรียมทดสอบ; `setActor` เปลี่ยน actor ของ fixture เท่านั้น ไม่ใช่ endpoint เปลี่ยน role ของบัญชีจริง

`tsconfig.test.json` กำหนดให้ TypeScript สร้าง CommonJS ใน `.test-build`; runner จึงรัน Node tests จาก output นี้และล้างเฉพาะ output ใน finally `.gitignore` กัน output เข้า Git และ `package.json` เชื่อมคำสั่ง `npm test` ไม่มีการเพิ่ม test dependency ใหม่

Tests ชุดนี้ไม่ใช่ Google OAuth integration หรือ browser E2E ทุกกรณี หลักฐานจาก mocked controller/service ต้องแยกจากการทดสอบ HTTP/browser/MySQL จริง

## 10. ลำดับเปิดไฟล์สำหรับฝึกตาม flow

เริ่ม Login:

1. `src/app/login/page.tsx`
2. `src/app/login/credentials-form.tsx`
3. `src/app/login/actions.ts`
4. `src/auth.ts`
5. `src/lib/auth/credentials.ts`
6. `src/lib/prisma.ts`
7. `src/lib/auth/current-user.ts`
8. `src/app/dashboard/page.tsx`

จากนั้นตามรายชื่อ:

1. `src/app/dashboard/users/page.tsx` หรือ `src/app/api/users/route.ts`
2. `src/modules/identity/users-server.ts`
3. `src/modules/identity/users-http.ts` สำหรับทาง API
4. `src/modules/identity/users.ts`
5. `src/modules/identity/users-repository.ts`
6. กลับมาดู `result` ของ Page หรือ `Response.json` ของ controller

ทุกครั้งให้ชี้ในโค้ดจริงให้ได้ว่า **ใครเรียก -> parameter มาจากไหน -> เรียกใครต่อ -> return/redirect/side effect ไปถึงไหน** ถ้าคอมเมนต์กับโค้ดไม่ตรง ให้ยึดโค้ดและทบทวนคอมเมนต์ ไม่แก้พฤติกรรมเพื่อให้ตรงคำอธิบาย
