# Conrad Time Tracking — เว็บติดตามงานฝากขาย

เว็บติดตามงานฝากขายนาฬิกาสำหรับลูกค้า สร้างด้วย React + TypeScript + Vite + Tailwind CSS มี Router, Lucide icons และ shadcn-style components ที่ใช้ Radix Dialog

**สถานะ: เชื่อม ERP จริงแล้ว ยังไม่เปิดให้ลูกค้าใช้** Production ที่ https://conrad-time-consignment-tracking.vercel.app build ด้วย `VITE_TRACKING_API=http` เรียก BFF บน Vercel ซึ่งเก็บ OTP และ session ใน Upstash Redis อ่าน ERP ผ่าน bridge และส่งอีเมล OTP ผ่าน Gmail API ([BFF](#bff-server-และ-api)) ทดสอบ OTP และหน้างานกับอีเมลจริงผ่านเมื่อ 21 ธันวาคม 2026 ข้อมูลตอนนี้มาจาก ERP `/dev` เท่านั้น ในเครื่อง `npm run dev` ยังเปิดเป็น demo โดยค่าเริ่มต้น ดู [Frontend preview](../docs/frontend-preview.md) สำหรับขอบเขตและผลตรวจ และ [Roadmap](../docs/roadmap.md) สำหรับงานถัดไป

## รันในเครื่อง

ต้องใช้ Node.js `>=22.12.0` และ npm รันจาก root ของ repository:

```sh
cd tracking-web
npm ci
npm run dev
```

เปิด URL ที่ terminal แสดง ปกติคือ `http://127.0.0.1:5173` จากนั้นรันคำสั่งต่อไปนี้ภายใน `tracking-web/`:

```sh
npm run typecheck
npm run build
npm run test
```

- `npm run dev` เปิด Vite development server ที่ loopback ในโหมด demo (ข้อมูลสมมติใน browser)
- `npm run dev:api` เปิดหน้าเว็บที่เรียก `/api/tracking` จริง โดย dev server รัน BFF กับ bridge จำลอง (งาน demo ชุดเดียวกัน และงานที่ ERP ส่งจริงจาก `fixtures/erp/`) และพิมพ์อีเมล OTP ลง terminal แทนการส่ง: ดูรหัสจากบรรทัด `[tracking dev] email to …` งาน `CT-DEMA-2345` มีไฟล์ภาพรับฝากให้ลองเปิด ส่วนเลข Tracking ของงานจาก ERP พิมพ์ไว้ที่บรรทัด `[tracking dev] ERP jobs …` ตอนเริ่ม
- `npm run typecheck` ตรวจ TypeScript project
- `npm run build` ตรวจ TypeScript แล้วสร้างไฟล์ static ใน `dist/`
- `npm run test` รัน Vitest หนึ่งรอบ ไม่ได้ยืนยันผล browser QA หรือ integration กับ ERP
- `npm run preview` ใช้ดู build ในเครื่องหลัง `npm run build`; ไม่ใช่การ deploy production

## เวอร์ชัน

อ้างอิง [package.json](package.json) และติดตั้งตาม `package-lock.json` ด้วย `npm ci`:

| Package | เวอร์ชัน |
|---|---|
| `react`, `react-dom` | `19.3.1` |
| `typescript` | `7.0.2` |
| `vite` | `8.3.5` |
| `tailwindcss`, `@tailwindcss/vite` | `4.3.3` |
| `react-router-dom` | `7.18.5` |
| `@radix-ui/react-dialog` | `1.3.1` |
| `@radix-ui/react-slot` | `1.5.0` |
| `class-variance-authority` | `0.7.1` |
| `clsx` | `2.1.1` |
| `tailwind-merge` | `3.7.0` |
| `lucide-react` | `1.63.0` |
| `vitest` | `5.0.5` |

## ทดลองใช้งาน

ไม่มี PIN ตายตัว: ทุกครั้งที่เข้าระบบจะได้รหัส OTP ใหม่ (demo ไม่ส่งอีเมลจริง จึงใส่รหัสของรอบนั้นลงช่องใน dialog ให้เลย กดยืนยันได้ทันที) งานแบ่งเป็นของเจ้าของสมมติ 2 คน (อีเมลสมมติ): งานของอีเมลเดียวกันสลับเปิดได้โดยไม่ต้องขอรหัสใหม่

| Tracking Code | Scenario | เจ้าของ |
|---|---|---|
| `CT-DEMA-2345` | วางจำหน่าย (ไม่ต้องซ่อม จึงข้ามขั้นซ่อมบำรุง) | A (`s•••@example.com`) |
| `CT-DEMF-2345` | ซ่อมบำรุง (อยู่ขั้น 3) | A |
| `CT-DEMG-2345` | กำลังขาย (อยู่ระหว่างดำเนินการขาย) | A |
| `CT-DEMB-2345` | รอโอนเงิน | A |
| `CT-DEMC-2345` | ชำระครบแล้ว | A |
| `CT-DEMD-2345` | คืนเจ้าของ | B (`m•••@example.com`) |
| `CT-DEME-2345` | ปรับปรุงยอดจ่ายหลังกลับรายการ | B |

เส้นทาง `/` เข้าใช้ 2 ขั้น: กรอกเลข Tracking แล้วกด "ติดตามสถานะ" จากนั้น dialog ([otp-dialog.tsx](src/features/search/otp-dialog.tsx)) ขอรหัส OTP ใหม่ 6 ตัว (อักษรอังกฤษตัวใหญ่และตัวเลข ตัด 0/O และ 1/I; กรอกตัวพิมพ์เล็กก็ได้) ที่ส่งไปอีเมลเจ้าของงาน: รหัสใช้ได้ 10 นาที ใช้ได้ครั้งเดียว มีนับถอยหลังเวลาหมดอายุ และปุ่ม "ส่งรหัสอีกครั้ง" ไม่มีเวลาถอยหลัง (กดซ้ำภายใน 60 วินาทีได้รหัสเดิมพร้อมข้อความว่าเพิ่งส่งไป; รหัสใหม่ทำให้รหัสเก่าใช้ไม่ได้; ส่งได้ไม่เกิน 5 ครั้งต่อชั่วโมงต่อเลข; ผิด 5 ครั้งต้องขอใหม่) เลข Tracking ที่รูปแบบถูกต้องเปิด dialog เสมอ และการขอรหัสตอบเหมือนกันไม่ว่ามีงานหรือไม่ (ไม่บอกอีเมลปลายทาง) รหัสผิด หมดอายุ หรือเลขไม่มีจริงก็ได้ข้อความเดียวกัน จึงไม่บอกว่ามีงานอยู่หรือไม่ การส่งอีเมลยังไม่ได้ทำ dialog ใน demo จึงใส่รหัสของรอบนั้นลงช่องให้เลย และมีลิงก์ "ดูตัวอย่างอีเมล" ข้าง "ส่งรหัสอีกครั้ง" ที่เปิดอีเมลจริงที่ลูกค้าจะได้รับ (ในตัวอย่าง ปุ่ม "ใส่รหัสในหน้าเว็บ" ยังไม่ลิงก์ไปหน้าเว็บ แสดงแค่หน้าตา) ([otp-email.ts](src/lib/otp-email.ts) สร้างทั้ง HTML และข้อความล้วน ส่งจาก `Conrad Time <conradtime@daytona-group.com>`): แถบ navy กับโลโก้ทอง, "รหัสยืนยันสำหรับติดตามฝากขาย", เลข Tracking กับเมือง IP อุปกรณ์และเวลาที่ขอ, รหัสช่องละตัว, ปุ่ม "ใส่รหัสในหน้าเว็บ" (อีเมลรัน script ไม่ได้ จึงคัดลอกเองไม่ได้ ปุ่มเป็นลิงก์ `/#otp=<เลข>.<รหัส>` ที่เปิดหน้าแรกพร้อม dialog กรอกรหัสไว้แล้ว รหัสหายจากแถบที่อยู่ทันที และลูกค้ายังต้องกดยืนยันเอง) และ "ถ้าไม่ใช่คุณโปรดแจ้งให้เราทราบ" ที่ลิงก์ไปช่องทางติดต่อ หัวเรื่องขึ้นต้นด้วยรหัส ("T2NP4U คือรหัส OTP ของคุณ") และข้อความ preview บอกเลขงานกับอายุรหัส การแจ้งเตือนบนมือถือจึงเห็นรหัสทันที ในตัวอย่าง เมือง IP และอุปกรณ์เป็นข้อมูลสมมติ (IP จากช่วงที่สงวนไว้สำหรับเอกสาร) ส่วน `/tracking` เป็นหน้าภาพรวมงาน, Timeline, ยอดเงิน และการเปิดหลักฐาน มีปุ่มสลับ scenario และจำลองโหลดไม่สำเร็จ/session หมดอายุ

Mock adapter ตรวจข้อมูลใน browser เท่านั้น session เป็นของเจ้าของ (อีเมลที่ได้รับรหัส) เก็บแค่เจ้าของ งานที่เปิดอยู่ และเวลาหมดอายุ 15 นาที ไม่เก็บรหัส งานอื่นของเจ้าของเดียวกันสลับเปิดได้โดยไม่ต่ออายุ session (`switchJob`) ส่วนงานของเจ้าของอื่นหรือเลขที่ไม่มีจริงได้ `OTP_REQUIRED` เหมือนกัน จึงเดาไม่ได้ว่าเลขมีจริงหรือเป็นของใคร และเก็บสำเนาไว้ใน `sessionStorage` ของแท็บ (key `ct-tracking-session`) การรีเฟรชหน้า `/tracking` จึงยังอยู่หน้าเดิมและโหลดข้อมูลล่าสุดใหม่ จนกว่า session หมดอายุหรือปิดแท็บ ค่าที่เก็บไว้ต้องเป็นงานที่มีอยู่ของเจ้าของที่บันทึกไว้และยังไม่หมดอายุจึงใช้ได้ การออกจากงานหรือ session หมดอายุล้างทั้ง memory และ storage ส่วนการเปิดงานใหม่ที่ไม่สำเร็จ (รหัสผิด) ไม่แตะ session เดิม รหัส OTP ที่รอใช้ใน demo เก็บใน `localStorage` (key `ct-tracking-codes`) ซึ่งทุกแท็บใช้ร่วมกัน ลิงก์แบบ `/#otp=` ที่เปิดในแท็บใหม่จึงใช้รหัสได้เหมือนระบบจริง พร้อมไว้สำหรับตอนเปิดลิงก์ปุ่มในอีเมล (ระบบจริงเก็บรหัสแบบ hash ฝั่ง server) ปุ่มสลับ scenario ของ demo เปิดงานโดยไม่ต้องขอรหัส (`openDemo` ใช้เฉพาะ demo) ระบบจริงควรใช้ cookie แบบ httpOnly จาก server แทน ไม่มี server authentication, cookie session จริง, persistent rate limit หรือการเชื่อม ERP/Drive

หลักฐาน 7 ประเภทเป็น HTML ใน Dialog: ภาพรับฝาก, เอกสารข้อตกลง, ภาพหลังซ่อมบำรุง, ประกาศ, รายละเอียดการขาย, ใบสรุปยอด และรายละเอียดการจ่าย (ภาพรับฝากกับภาพหลังซ่อมใช้ [photo-preview.tsx](src/features/evidence/previews/photo-preview.tsx) ร่วมกัน) ปุ่มดาวน์โหลดสร้างไฟล์ข้อความ `.txt` จริงผ่าน Blob ภาพนาฬิกาเป็น AI illustration ไม่ใช่ภาพตรวจรับลูกค้า ไม่มี PDF หรือสลิปธนาคารจริง และไม่สร้างลิงก์ประกาศภายนอกปลอม

ยอดเงินใช้ decimal string; `null` หมายถึงยังไม่ระบุ ไม่ใช้แทนศูนย์ การเงินแสดงเฉพาะยอดรายเรือนที่ fixture ระบุ แยกเงินโอนกับ WHT และไม่อนุมานการเรียกคืนเงินสดจากการ reverse บัญชี

## Source ปัจจุบัน

```text
src/
├── App.tsx                 # Layout + routes เท่านั้น
├── styles.css              # Tailwind + theme tokens (ชื่อแบบ shadcn/ui)
├── components/
│   ├── ui/                 # shadcn-style primitives: button, card, input, pin-input, label, badge, separator, dialog
│   └── layout/             # header, footer, demo banner, brand, help dialog
├── features/
│   ├── search/             # หน้า / : พื้นหลังลายน้ำดาว, ฟอร์มเลข Tracking, dialog รหัส OTP, watch showcase, แถบแบรนด์, ขั้นตอนใช้งาน
│   ├── tracking/           # หน้า /tracking : card ภาพรวม (นาฬิกา + สถานะ + ข้อมูลงาน), timeline, การเงิน, demo controls, useTrackingPage
│   └── evidence/           # Dialog หลักฐาน, previews 7 ประเภท, ดาวน์โหลด .txt
├── hooks/                  # useTrackingSession (session + หมดอายุ), useScrollToHash
├── lib/                    # cn() และ format วันที่/ยอดเงิน
├── data/                   # Fixtures, mock adapter และ adapter tests
└── types/                  # Customer DTO v0 และ frontend-only demo fields
```

Import ภายใน `src/` ใช้ alias `@/` (ตั้งใน `tsconfig.app.json` และ `vite.config.ts`) สีและ radius อยู่ใน `styles.css` เป็น token เช่น `bg-primary`, `text-muted-foreground`, `text-bronze` ไม่ใส่ค่าสีตรงใน component

| พาธ | หน้าที่ |
|---|---|
| [src/hooks/use-tracking-session.ts](src/hooks/use-tracking-session.ts) | Sign in/out, job ปัจจุบัน และ sign out เมื่อ session หมดอายุ (นับต่อหลังรีเฟรชด้วย) |
| [src/features/tracking/use-tracking-page.ts](src/features/tracking/use-tracking-page.ts) | Refresh, เปิดหลักฐาน และสลับ scenario ทีละ request |
| [src/features/evidence/evidence-dialog.tsx](src/features/evidence/evidence-dialog.tsx) | Dialog หลักฐานและคืน focus ให้ปุ่มที่เปิด |
| [src/lib/format.ts](src/lib/format.ts) | Format วันที่ไทยและยอดเงิน; `null` แสดงเป็น "ยังไม่ระบุ" ไม่ใช่ศูนย์ |
| [src/data/mock-tracking-adapter.ts](src/data/mock-tracking-adapter.ts) | Session จำลอง (เก็บใน sessionStorage ของแท็บ) และการอ่านข้อมูล |
| [src/data/mock-tracking-adapter.test.ts](src/data/mock-tracking-adapter.test.ts) | Unit tests สำหรับ mock adapter |
| [public/images/watch-editorial.jpg](public/images/watch-editorial.jpg) | ภาพประกอบที่สร้างด้วย AI สำหรับ demo ขนาดประมาณ 226 KB |
| [public/brands/](public/brands/) | โลโก้แบรนด์นาฬิกา 10 แบรนด์ (PNG พื้นใส กว้าง 400px) จากสไลด์ Accepted Brands ของร้าน ใช้ในแถบแบรนด์หน้าแรก |
| [public/images/showcase/](public/images/showcase/) | ภาพนาฬิกา 7 เรือนพื้นหลังโปร่งใสที่ได้รับจากเจ้าของงาน ใช้ใน watch showcase หน้าแรก (เปลี่ยนทุก 10 วินาที, ปัดหรือลากซ้ายขวาได้) |

### คำขอปรับแผนการขาย (ตัวอย่าง)

แถบใต้ภาพรวมใน [sale-change-actions.tsx](src/features/tracking/sale-change-actions.tsx) ให้ทดลองขอเปลี่ยนเป็นขายขาดหรือขอปรับลดราคาฝากขาย เมื่อยังไม่มีผู้จองหรือการขายสำเร็จ มีหมายเหตุไม่บังคับและสถานะคำขอตัวอย่างที่รอตรวจสอบ ป้องกันส่งซ้ำ และดูรายละเอียดได้หลังรีเฟรชหรือสลับกลับมางานเดิมภายใน session เดียวกัน งานที่มีผู้จอง ขายแล้ว สรุปยอด จ่ายแล้ว หรือคืนเจ้าของไม่เปิดคำขอใหม่

คำขอใน [sale-change-demo.ts](src/features/tracking/sale-change-demo.ts) เก็บเฉพาะในแท็บของการทดลอง ไม่ส่งเจ้าหน้าที่หรือ ERP และไม่แก้ราคา สถานะ Timeline หรือยอดการเงิน ราคาขาย 390,000 บาทเป็นข้อมูลสมมติที่แยกจากยอดสุทธิผู้ฝาก 350,000 บาท เมื่อเชื่อมข้อมูลจริงต้องเพิ่มราคาขายและความสามารถส่งคำขอใน API พร้อมระบบรับคำขอของร้านก่อน; โหมด HTTP ยังไม่แสดงแถบนี้ ทดสอบการตรวจราคา คำขอซ้ำ การแยกงานและ session ตลอดจน storage ที่ใช้ไม่ได้ใน [sale-change-demo.test.ts](src/features/tracking/sale-change-demo.test.ts)

### หน้าฟอร์มเตรียมสำหรับ LIFF

ฟอร์มทดลองอยู่ที่ `/line/consignment` ใน [consignment-form-page.tsx](src/features/consignment/consignment-form-page.tsx) มี 3 ขั้น: ข้อมูลผู้ติดต่อ → ข้อมูลนาฬิกา → รูปภาพ และหน้าตรวจสอบข้อมูล กล่องกับใบประกันเป็น checkbox อิสระ ไม่มีช่องขนาดหน้าปัด หน้าแยกมี layout และชื่อหน้า TH/EN ของตัวเอง โดยไม่เริ่ม session/timer ของหน้าติดตามงาน

นี่เป็น frontend prototype เท่านั้น ยังไม่มี LIFF SDK, LIFF ID, เมนูเปิดฟอร์มใน OA, API รับคำขอ หรือการส่งข้อความจริง ข้อมูลอยู่ใน React memory และรูปเป็น local object URL สูงสุด 4 ภาพ ชนิด JPG/PNG/WebP ไม่เกิน 8 MB ต่อภาพ ไม่มีการอัปโหลดหรือบันทึกลง browser storage; รูปถูกคืนหน่วยความจำเมื่อลบหรือออกจากหน้า การรีเฟรชล้างแบบฟอร์มทั้งหมด ก่อนเปิดใช้งานจริงต้องเชื่อม LINE Login/LIFF และระบบเก็บรูปที่ LINE เข้าถึงได้ พร้อมตรวจสิทธิ์และข้อมูลฝั่งเซิร์ฟเวอร์อีกครั้ง

### Brand (Conrad Time Brand Manual 2024)

ธีมใน [src/styles.css](src/styles.css) ใช้ค่าจาก Brand Manual 2024 ผ่าน token ชื่อแบบ shadcn/ui:

| Token | ค่า | ใช้กับ |
|---|---|---|
| `primary` / `navy` | `#0f1c32` (PANTONE 540 C) | ปุ่มหลัก, แถบบน, card ภาพรวมหน้า tracking |
| `gold` → `gold-light` | `#9d7b5c` → `#e3d4b0` (2318 C → 468 C) | `text-gold-gradient` บนพื้น navy, เส้นและไอคอน |
| `sand` | `#d1bdac` (4755 C) | เส้นขอบ footer |
| `bronze` | `#846649` (2319 C) | ตัวอักษรเล็กสีทอง (gold `#9d7b5c` contrast บนขาวไม่ถึง 4.5:1) |

ฟอนต์: หัวข้อ `font-heading` = Tiller → Than → Plus Jakarta Sans (Latin) → Noto Serif Thai (ไทย); เนื้อหา `font-sans` = Plus Jakarta Sans → Sukhumvit Set → Noto Sans Thai ฟอนต์ Tiller, Than และ Sukhumvit Set ไม่มีไฟล์เว็บใน repository จึงใช้เมื่อเครื่องผู้ใช้มีอยู่แล้ว (Sukhumvit Set มีบน macOS/iOS) หากได้ไฟล์และสิทธิ์ใช้งานบนเว็บ ให้เพิ่ม `@font-face` แล้วชื่อใน stack จะถูกใช้ก่อนโดยอัตโนมัติ

โลโก้ [public/brand/conrad-time-logo-gold.png](public/brand/conrad-time-logo-gold.png) คือ Primary Logo แนวนอนสีทองบนพื้นขาว ตัดจากภาพ 300 ppi ในหน้า 10 ของ Brand Manual (ไฟล์ PDF เป็น raster ไม่มี vector) ใช้บนพื้นขาวเท่านั้นและสูงไม่ต่ำกว่า 48px ตามขนาดขั้นต่ำ 1.2 ซม. Navbar ใช้สัญลักษณ์ดาว [public/brand/conrad-time-symbol-gold.png](public/brand/conrad-time-symbol-gold.png) (พื้นใส แยกสีทองออกจากพื้นขาวของภาพต้นฉบับ) ตามด้วยตัวอักษร CONRAD TIME (Cormorant Garamond, `font-wordmark`) ตามที่เจ้าของงานกำหนด ซึ่งต่างจาก Brand Manual ที่ไม่แนะนำให้ย้ายดาวไปข้างตัวอักษร ส่วน footer และเอกสารหลักฐานใช้โลโก้เต็ม favicon และ apple-touch-icon ใช้สัญลักษณ์ดาวจากภาพเดียวกัน หากมีไฟล์ SVG ต้นฉบับควรแทนที่เพื่อความคมชัด

Navbar เป็น "liquid glass" เต็มความกว้างค้างชิดขอบบน (blur 50px, พื้นขาว 30%, เส้นล่าง 1px, ไฮไลต์ด้านใน; browser ที่ไม่รองรับ `backdrop-filter` ได้พื้นขาวทึบแทน) ส่วนบนของหน้าแรกไม่มีการ์ดครอบฟอร์มแล้ว ([search-page.tsx](src/features/search/search-page.tsx)): ฝั่งซ้ายเริ่มด้วยป้ายแคปซูลกระจก (utility `glass` แบบเดียวกับ navbar) ดาวสีเหลืองทอง 5 ดวง (`text-star`) กับ "คะแนน 4.9/5 จากกลุ่มลูกค้า" ในแถวของตัวเอง (ตัวเลขเขียนไว้ในโค้ด ต้องแก้เองเมื่อคะแนนเปลี่ยน; ดาวเป็นของตกแต่ง screen reader อ่านแค่ข้อความ) ตามด้วยหัวข้อชิดซ้าย "ตรวจสอบสถานะ / ฝากขายนาฬิกา" (ตัดบรรทัดได้เฉพาะระหว่างสองวลีนี้) และข้อความรอง ("ผ่านหมายเลข Tracking" ไม่แยกบรรทัด) แล้วจึงเป็นฟอร์ม ([tracking-login-form.tsx](src/features/search/tracking-login-form.tsx)): ป้าย "Tracking ID" มีปุ่ม i ต่อท้าย (เฉพาะโหมด demo; [sample-info.tsx](src/features/search/sample-info.tsx)) กดแล้วมีข้อความสั้นๆ เรื่องการดูตัวอย่างก่อนพร้อมปุ่ม "เปิดตัวอย่าง" (ปิดด้วย Esc หรือกดนอกกล่อง) ช่อง Tracking ID กับปุ่ม "ติดตามสถานะ" ทรงแคปซูลวางคู่กัน คำแนะนำอยู่ใต้ทั้งสองอย่าง เลขผิดรูปแบบจะถูกล้างออกจากช่อง และคำแนะนำเปลี่ยนเป็น "กรอกเลข Tracking ในรูปแบบ CT-XXXX-XXXX หรือ ติดต่อ Conrad Time" ที่กดเปิด dialog ติดต่อได้ (หายเมื่อเริ่มพิมพ์ใหม่) (เลขรูปแบบถูกแต่ไม่มีจริงยังไปขั้น OTP เหมือนกัน เพื่อไม่บอกว่ามีงานอยู่หรือไม่ และ dialog นั้นมีทางติดต่อของตัวเอง) ถัดมาเป็น badge 3 อัน (เพียง 6 ขั้นตอนง่ายๆ, ตรวจสอบได้ทุกขั้นตอน, ป้องกันด้วยรหัส OTP) ฝั่งขวาเป็นนาฬิกาที่เริ่มระดับเดียวกับตัวอักษรหัวข้อ (ตั้งแต่ lg กรอบภาพสูงคงที่ 440px, 480px ตั้งแต่ xl และยกขึ้นไปในแถวป้าย เพราะตัวนาฬิกากินพื้นที่ 80% กลางกรอบ) บนมือถือเรียงหัวข้อ → ฟอร์ม → นาฬิกา (ปุ่มลงไปอยู่ใต้ช่อง) จึงเห็นช่องกรอกตั้งแต่เปิดหน้า เมนู navbar มี "คอนราดไทม์" (ลิงก์ไปเว็บหลัก [conradtime.com](https://conradtime.com/) ในแท็บใหม่ ซึ่งมีช่องทางติดต่อ) แล้วตามด้วยชื่อเดียวกับ breadcrumb หน้า tracking: "ค้นหาฝากขาย" (ฟอร์มบนหน้าแรก `/#tracking-form`), "ติดตามฝากขาย" (`/tracking`; เป็นสีเทาอ่อนและกดไม่ได้จนกว่าจะยืนยันรหัส OTP และกลับเป็นแบบนั้นเมื่อออกจากงานหรือ session หมดอายุ ถ้าพิมพ์ URL นี้เองโดยยังไม่ได้เปิดงานจะพากลับไปที่ฟอร์มค้นหา โดยไม่ขึ้นข้อความ session หมดอายุ) และ "วิธีติดตามฝากขาย" เส้นทองใต้เมนูมีเส้นเดียว เลื่อนไหลไปใต้ส่วนที่กำลังดู: บนหน้า tracking อยู่ที่ "ติดตามฝากขาย" บนหน้าแรกขึ้นที่ "วิธีติดตามฝากขาย" เมื่อส่วนนั้นขึ้นมาถึงครึ่งบนของจอ (หรือเลื่อนถึงล่างสุด) นอกนั้นอยู่ที่ "ค้นหาฝากขาย" กดเมนูซ้ำ (เช่น URL เป็น `/#how-it-works` อยู่แล้ว) ก็เลื่อนไปส่วนนั้นอีกครั้ง ด้านขวาเป็นธงสลับภาษา ([public/flags/](public/flags/)): แสดงธงของภาษาที่ใช้อยู่ กดแล้วสลับไปอีกภาษา ต่ำกว่า 1024px (lg) เมนูทั้งหมดย้ายไปอยู่ในปุ่มเมนูข้างธง เพราะชื่อเมนู 4 อันกับโลโก้ไม่พอวางบรรทัดเดียวบนแท็บเล็ต (ปิดเองเมื่อเลือกลิงก์ กด Esc หรือแตะนอกเมนู) ปุ่ม "ติดตามสถานะ" เป็น navy เต็ม ข้อความกลางพร้อมลูกศร เหมือนปุ่มยืนยันใน dialog รหัส OTP แต่เป็นทรงแคปซูลให้เข้าคู่กับช่องกรอก ส่วนปุ่มอื่นในเว็บยังมุมเหลี่ยมตาม Brand Manual แถบ "แบรนด์ที่เราดูแล" ใต้ hero ใช้โลโก้ 10 แบรนด์จากสไลด์ Accepted Brands (หน้า 3) ที่เจ้าของงานให้มา เก็บใน [public/brands/](public/brands/) แสดงเป็นสีจริงของแต่ละแบรนด์และเลื่อนวนต่อเนื่อง (`animate-marquee`) และอยู่นิ่งแบบตัดบรรทัดเมื่อผู้ใช้ตั้งลดการเคลื่อนไหว

พื้นหลังหน้าแรกตั้งแต่หลัง navbar ลงมาถึงก่อน footer ([star-backdrop.tsx](src/features/search/star-backdrop.tsx)) เป็นผ้าซาตินสีขาว: รอยพับแนวนอนโค้ง S 7 รอย สันเป็นไฮไลต์ขาว ร่องเป็นเงาเทาอ่อน แต่ละรอยเป็นแผ่นยาวปลายจางสองข้าง เลื่อนจากมุมซ้ายบนไปมุมขวาล่างโดยยังเป็นระนาบแนวนอน (`silk-fall` 46–76 วินาทีต่อรอบ) และเคลื่อนเองไม่พร้อมกัน (dynamic wave): ความเร็ว ความลึก และจุดเริ่มของแต่ละรอยต่างกัน กำหนดใน array `folds` ลายผ้าเป็น PNG รอยพับเดียวกว้างสองคาบคลื่น ปลายจางในตัวภาพ ([public/brand/silk-fold.png](public/brand/silk-fold.png)) `--silk-tile` คือความกว้างหนึ่งคาบ (`min(110vw, 1600px)`) ผูกกับจอเพื่อให้มือถือเห็นคลื่นเกือบเต็มลูกและไม่ดูเอียง ด้านบนผ้าเป็นลายน้ำดาว Conrad Time (สัญลักษณ์ดาวทอง 36px ทุก 160px สลับครึ่งช่อง) วาดด้วย WebGL ใน [star-field.ts](src/features/search/star-field.ts) ให้ดาวตอบสนองต่อคลื่นทีละพิกเซล: เมื่อสันคลื่นผ่าน เฉพาะส่วนของดาวที่อยู่ใต้สันจะนูนขึ้นตามแนวตั้งฉากกับสัน และมีแถบแสงทอง (โทนและความกว้างเดียวกับ glint เดิม) ไล่จากขอบที่คลื่นแตะก่อนไปจนสุดอีกขอบ ส่วนในร่องเงาใต้สันดาวจะหรี่ลง ทุก frame script อ่านความคืบหน้าของ animation แต่ละรอยพับแล้วส่งตำแหน่งให้ shader ซึ่งคำนวณสันจากสมการเดียวกับภาพผ้า เพื่อไม่ให้หน้าหน่วง: ผ้าใช้ bitmap แทน SVG ที่มี blur filter และแต่ละรอยเป็น `<img>` layer เดียวที่ animate เฉพาะ transform, shader ข้ามพิกเซลที่ไม่ใกล้ดาวและรอยพับที่อยู่ไกลก่อนคำนวณ, canvas ครอบแค่จอบวกระยะเผื่อทางทิศที่ scroll และวาดไม่เกิน 60 ครั้งต่อวินาที (วัดบน Intel UHD 630 ได้ 60fps คงที่) ถ้าเครื่องไม่มี WebGL แบบ hardware จะไม่มีดาว แต่หน้าอื่นทำงานปกติ ผู้ใช้ที่ตั้งลดการเคลื่อนไหวเห็นรอยพับกับดาวนิ่ง รอยพับกระจายตามแนวเดิม (`silk-fold-at`)

ส่วนวิธีติดตามงาน ([how-it-works.tsx](src/features/search/how-it-works.tsx)) แบ่งซ้ายขวาเท่ากัน: ซ้ายเป็นวีดีโอสาธิตการใช้งานจริง (กรอกเลข Tracking → กดติดตามสถานะ → กรอกรหัส OTP → ดูหน้าสถานะ Timeline และหลักฐาน) ขอบจางเข้ากับพื้นหลังด้วย utility `feather-edges` (28px บน desktop, 16px บนมือถือ จางตามเส้นโค้ง smoothstep จึงไม่เห็นเส้นเริ่มหรือสิ้นสุด) ขอบจางอยู่ด้านในกรอบเท่านั้น ด้านนอกไม่มีเงาหรือส่วนที่ล้นออกมา กรอบวีดีโอจึงเท่ากับคอลัมน์ card ข้างๆ พอดี ขวาเป็น card 3 ขั้นตอนแบบ glass เดียวกับ card กรอกเลข Tracking และ card ของขั้นที่วีดีโอกำลังแสดงจะขึ้นขอบทอง กด card ไหน วีดีโอจะข้ามไปเล่นขั้นนั้น (เล่นต่อแม้เคยกดหยุดไว้) บนมือถือ card ซ้อนเป็นกองโชว์ทีละใบ: พอวีดีโอถึงขั้นถัดไป card ถัดไปเลื่อนจากข้างหลังลงมาข้างหน้า ใบเดิมไปอยู่หลังสุด (card ข้างหลังเป็นแผ่นว่าง และตัวหนังสือใบเก่าหายก่อนใบใหม่ขึ้น จึงไม่เห็นตัวหนังสือซ้อนกัน) ใต้กองมีขีดบอกขั้นที่กดเปลี่ยนขั้นได้ ส่วน desktop เรียง 3 card ตามปกติ ไม่มีขีด วีดีโอ ([public/media/how-it-works-demo.mp4](public/media/how-it-works-demo.mp4), H.264 1280×800 20.8 วินาที, poster `how-it-works-demo.jpg`) อัดจาก flow จริงของโหมด demo ด้วย Chrome headless (ซ่อนแถบ "ลองดูสถานะอื่นๆ" เพราะลูกค้าจริงไม่เห็น) แล้วใส่ cursor และการซูมภายหลัง เล่นเองแบบไม่มีเสียงวนซ้ำเฉพาะตอนอยู่บนจอ มีปุ่มหยุด/เล่น และไม่เล่นเองสำหรับผู้ใช้ที่ตั้งลดการเคลื่อนไหว ถ้าเปลี่ยนวีดีโอ ให้แก้เวลาเริ่มของแต่ละขั้น (`STEP_STARTS`) ให้ตรงกับวีดีโอใหม่

หน้า `/tracking` ขึ้นต้นด้วยแถวเดียว: breadcrumb "หน้าแรก › ค้นหาฝากขาย › ติดตามฝากขาย CT-…" ("ค้นหาฝากขาย" พาไปที่ฟอร์มกรอกเลข Tracking บนหน้าแรก `/#tracking-form`) ทางซ้าย และปุ่ม "เปลี่ยนเลข Tracking" ทางขวา (บนมือถือซ่อน "หน้าแรก" เพราะโลโก้พากลับหน้าแรกได้ และปุ่มเหลือแค่ไอคอน แถวจึงยังพอดีบรรทัดเดียว) กดปุ่มนี้แล้วช่องกรอกเลข Tracking ถัดไปค่อยๆ เผยออกจากขอบปุ่มไปทางซ้ายพร้อมจางเข้า (0.3 วินาที) ทับตำแหน่งปุ่ม แถวจึงไม่ขยับ ([switch-job.tsx](src/features/tracking/switch-job.tsx); ต่ำกว่า 1024px ช่องคลุมเต็มแถวและ breadcrumb จางหายใต้ช่อง เพราะวางข้างกันแล้ว breadcrumb ตัดบรรทัด; ปุ่มกับ breadcrumb หายเร็วตอนเปิด และกลับมาหลังช่องพับเกือบหมดตอนปิด จึงไม่ซ้อนกัน; Esc หรือ × พับช่องกลับเป็นปุ่ม) ช่องกับปุ่ม "ถัดไป" เป็นทรงแคปซูลแบบเดียวกับหน้าแรก ใต้ช่องบอก "อีเมล s•••@example.com" (หรือคำเตือน) โดยข้อความจบไม่เกินขอบขวาของปุ่ม "ถัดไป" ไม่ล้นไปใต้ปุ่ม ×: เลขของอีเมลเดียวกับงานที่เปิดอยู่จะเปิดเลยโดยไม่ขอรหัส ส่วนเลขของอีเมลอื่น (หรือเลขที่ไม่มีจริง ตอบเหมือนกัน) จะส่งรหัส OTP ไปอีเมลเจ้าของเลขนั้นแล้วถามด้วย dialog เดียวกับหน้าแรก จึงเปิดงานถัดไปได้โดยไม่ต้องกลับหน้าแรก ระหว่างนั้นงานเดิมยังเปิดอยู่ (รหัสผิดหรือกดยกเลิกก็ยังดูงานเดิมต่อได้) เลขผิดรูปแบบหรือเลขที่เปิดอยู่แล้วจะขึ้นเตือนในช่อง ส่วนการออกจากงานใช้ลิงก์ "กลับไปหน้าค้นหา" ท้ายหน้า ไม่มีหัวข้อใหญ่ที่มองเห็น (h1 มีเฉพาะสำหรับ screen reader) ตามด้วย card ภาพรวมสี navy ใบเดียว ([consignment-overview.tsx](src/features/tracking/consignment-overview.tsx)) ที่รวมสิ่งที่ลูกค้าดูก่อน: นาฬิกา (ฝั่งชื่อขึ้นต้นด้วยแบรนด์สีทองแทนป้าย "Your Timepiece" เดิม ตามด้วยชื่อรุ่นและ Ref.; รูปพื้นภาพเป็น navy อยู่แล้ว จึงจางกลืนเข้า card: ลงล่างบนมือถือ ไปทางขวาตั้งแต่ lg) ข้างๆ เป็นข้อมูลงานเรียงจากบนลงล่าง: บนคือ Tracking, หมายเลขประจำเรือน, วันที่รับฝากขาย และวันที่ฝากขายสำเร็จ วาง 2×2 (วันที่แบบ `10-ต.ค.-2569`; วันที่ฝากขายสำเร็จคือวันของ event ขายสำเร็จที่ไม่ถูกแก้ไขภายหลัง ถ้ายังไม่ขายแสดง `dd-mm-yyyy` และ screen reader อ่านว่า "ยังไม่ระบุ") ล่างคือหมายเหตุพร้อมไอคอนเรียงแนวนอน (ฝากขายกับมืออาชีพ, ป้องกันการเข้าถึงข้อมูล) ตั้งแต่ md ฝั่งแบรนด์กับฝั่งข้อมูลงานกว้างเท่ากันและไม่มีเส้นคั่น ชื่อรุ่นยาวตัดบรรทัดแบบสมดุลในครึ่งของตัวเอง และชื่อรุ่นเกิน 20 ตัวอักษรใช้ตัวเล็กลงหนึ่งขั้น และแถวล่างเต็มความกว้างเป็นแผ่นกระจกใส (utility `glass-clear`: สูตรเดียวกับ `glass` ของหน้าแรก คือ blur 50px, พื้นขาวบาง, เส้นขอบ และไฮไลต์ด้านในขอบบน ปรับค่าให้เข้ากับพื้น navy และมีแสงเงาจางจากมุมซ้ายบน แทนเส้นคั่นเดิม) แสดงสถานะปัจจุบัน (จำนวนขั้นตอนหลักที่ผ่านแล้วอยู่บรรทัดเดียวกัน) กับแถบ 6 ขั้นหลัก (ตรวจสอบ, เอกสารข้อตกลง, บริการซ่อมบำรุง, วางจำหน่าย, ขาย, จ่ายผู้ฝาก; ชื่อและลำดับอยู่ใน [stages.ts](src/features/tracking/stages.ts)): ขั้นที่เสร็จและขั้นที่กำลังทำเป็นแถบทองเต็ม (ขั้นที่กำลังทำชื่อเป็นสีทองอ่อน ส่วนจุดหน้า "สถานะปัจจุบัน" บอกว่าต้องให้ความสนใจหรือไม่) ขั้นที่งานนี้ไม่ต้องใช้เป็นแถบทองจางชื่อ "ไม่ต้องซ่อม" และนับเป็นขั้นที่ผ่านแล้ว ตั้งแต่ sm มีชื่อใต้แถบ (ตัดบรรทัดได้) บนมือถือชื่อและสถานะของแต่ละขั้นมีเฉพาะสำหรับ screen reader หัวข้อสถานะปัจจุบันเป็นชื่อขั้นย่อยล่าสุด card จัดระยะให้กระชับ บน desktop สูงราว 330px (ชื่อรุ่นยาวสูงขึ้นตามจำนวนบรรทัด) และบนจอแคบรูปเป็นแนวกว้าง (16:10 บนมือถือ, 5:2 ช่วง sm–lg) สถานะที่ต้องให้ความสนใจ (คืนเจ้าของ, ปรับปรุงยอดจ่าย) จุดหน้า "สถานะปัจจุบัน" เป็นสีเหลืองแทนสีเขียว ถ้ามียอดเงินแล้ว สรุปยอดของเรือนนี้ ([finance-card.tsx](src/features/tracking/finance-card.tsx)) ตามมาเต็มความกว้าง (ตั้งแต่ lg ยอดสุทธิอยู่ซ้าย รายการแยกยอดอยู่ขวา) แล้วจึงเป็น timeline เต็มความกว้าง ([job-timeline.tsx](src/features/tracking/job-timeline.tsx)) เรียงล่าสุดอยู่บนเสมอ เป็นรายการเดียวไม่มีหัวข้อขั้น บนมือถือจัดแบบหน้าติดตามพัสดุ: วันที่ (`28 ต.ค. 69`) กับเวลาอยู่ซ้าย ตามด้วยเส้นจุด แล้วจึงเป็นขั้นตอน รายการล่าสุดจุดสีทองและตัวหนังสือเข้ม รายการก่อนหน้าเป็นสีเทา ปุ่มหลักฐานอยู่ใต้คำอธิบาย ตั้งแต่ sm ใช้ไอคอนบนเส้นและวันที่ชิดขวาเหมือนเดิม timeline ไม่มีหัว card และไม่มีปุ่มดูข้อมูลล่าสุดแล้ว (หัวข้อหน้าบอกอยู่แล้ว และรีเฟรชหน้าเว็บก็ได้ข้อมูลล่าสุด) ปุ่มหลักฐานทุกปุ่มกว้างเท่ากัน (12rem) ไอคอนกับชื่อชิดซ้าย ลูกศรชิดขวา จึงเรียงเป็นแนวเดียวกัน ตั้งแต่ sm ปุ่มดูหลักฐานอยู่ขวามือใต้วันที่ ในคอลัมน์กว้างเท่ากันทุกขั้น และคำอธิบายจองความสูงไว้เท่าปุ่ม (2 บรรทัดช่วง sm–lg) โดยข้อความชิดซ้ายและอยู่กลางแนวตั้ง ตรงกับกลางปุ่ม ขั้นที่มีหลักฐานจึงสูงเท่าขั้นที่ไม่มี ยกเว้นคำอธิบายยาวจนตัดบรรทัดเพิ่ม บนมือถือปุ่มยังอยู่ใต้คำอธิบาย

Footer ([site-footer.tsx](src/components/layout/site-footer.tsx)) เป็นหินอ่อนโทนกรมแบบ onyx มีรอยแตกตามธรรมชาติ (แตกกิ่ง หยัก เรียวหายเป็นช่วง) หลายเส้นเติมทองแบบ kintsugi ภาพสร้างขึ้นเองด้วย procedural noise ไม่ได้มาจากภาพถ่าย มีสองขนาดให้คมพอดีความละเอียดจอ: [footer-marble.jpg](public/brand/footer-marble.jpg) (3200×480 สำหรับแท็บเล็ตขึ้นไป) และ [footer-marble-phone.jpg](public/brand/footer-marble-phone.jpg) (1200×900 สำหรับมือถือ) เลือกด้วย `<picture>` และโหลดแบบ lazy เพราะอยู่ล่างสุดของหน้า แต่ละขนาดมีคู่ที่ไม่มีรอยแตก (`-plain`) วางเป็นชั้นล่าง ส่วนชั้นที่มีรอยแตกเจาะวงรีนุ่มๆ ตรงโลโก้ (ตำแหน่งวัดจากหน้าจอจริงด้วย ResizeObserver) รอยแตกจึงไม่ทับโลโก้ในทุกขนาดจอ ขอบบนของ footer ทอดเงาขึ้นไปบนหน้าเว็บและมีเส้นทองรับแสง ให้ดูเป็นแผ่นนูนลอยขึ้นมา มีโลโก้ทอง (ทำพื้นหลังให้โปร่งแล้ว ใช้ได้ทั้งบนพื้นขาวและพื้นกรม) ไอคอนช่องทางติดตามเรียงตามที่เจ้าของงานกำหนด: Facebook, Instagram, YouTube, TikTok, Lemon8, LINE Official, WhatsApp ลิงก์มาจากสไลด์ "Our digital channels" ของ deck บริษัท ส่วน WhatsApp ได้จากเจ้าของงาน เก็บใน `CHANNEL_URLS` ([src/lib/links.ts](src/lib/links.ts)) ไอคอนเป็น path สีเดียวจาก Simple Icons (CC0) ส่วน Lemon8 ไม่มีใน Simple Icons จึงวาดขึ้นเองให้เข้าชุด ([channel-icons.tsx](src/components/layout/channel-icons.tsx))

### ภาษา (TH / EN)

ทุกครั้งที่เปิดเว็บจะเริ่มเป็นภาษาไทยเสมอ (ไม่จำภาษาที่เลือกไว้ข้ามการโหลดหน้าใหม่) สลับเป็นอังกฤษได้จากธงบน navbar ([language-switcher.tsx](src/components/layout/language-switcher.tsx)) และตั้ง `<html lang>` กับชื่อแท็บตามภาษา ข้อความที่เห็นบนหน้าใช้ `StableText`: วางทั้งสองภาษาซ้อนกันในตำแหน่งเดียวและแสดงทีละภาษา กล่องจึงใหญ่เท่าภาษาที่ยาวกว่า และการสลับภาษาไม่ทำให้ส่วนอื่นเลื่อน ข้อความอังกฤษเขียนให้ยาวไม่เกินภาษาไทยในทุกขนาดจอ ภาษาไทยจึงไม่มีช่องว่างเกิน (ถ้าแก้ข้อความ ควรเช็คจำนวนบรรทัดของทั้งสองภาษา) ระบบอยู่ใน [src/lib/i18n.tsx](src/lib/i18n.tsx): ข้อความของแต่ละ component เก็บไว้ในไฟล์ของ component นั้นเป็นคู่ `th` / `en` ด้วย `defineCopy` (TypeScript บังคับให้ทั้งสองภาษามี key ครบเท่ากัน) แล้วเลือกด้วย `useCopy` ตอนนี้แปลแล้ว: navbar, footer, หน้าแรกทั้งหน้า (หัวข้อ ฟอร์ม นาฬิกา แถบแบรนด์ วิธีติดตามงาน), dialog รหัส OTP และ dialog ติดต่อ ส่วนหน้า Tracking, Timeline, เอกสารตัวอย่าง และข้อมูลตัวอย่างยังเป็นภาษาไทย จะแปลหลัง flow เสร็จ วีดีโอสาธิตยังเป็น UI ภาษาไทย

### Blocks จาก blocks.so

UI บางส่วนดัดแปลงจาก [blocks.so](https://blocks.so) ของ Ephraim Duncan ([MIT License](https://github.com/ephraimduncan/blocks/blob/main/LICENSE)) โดยใช้ Radix เดิมของโปรเจกต์ (`asChild`) แทน Base UI (`render`) และเปลี่ยน `@tabler/icons-react` เป็น `lucide-react` จึงไม่เพิ่ม dependency:

| Block | ใช้ที่ |
|---|---|
| `login-07` Login Full Page with Icons | ช่องกรอกที่มีไอคอนนำหน้าใน [tracking-login-form.tsx](src/features/search/tracking-login-form.tsx) (ไม่ใช้การ์ดและเส้นคั่น "หรือ" แล้ว) |
| `onboarding-03` Onboarding Steps with Progress | [how-it-works.tsx](src/features/search/how-it-works.tsx) |
| `onboarding-06` Onboarding Timeline | [job-timeline.tsx](src/features/tracking/job-timeline.tsx) |
| `stats-06` Stats with Status | แถบขั้นตอนหลักใน [consignment-overview.tsx](src/features/tracking/consignment-overview.tsx) |
| `stats-14` / `stats-15` Usage / Value Breakdown | [finance-card.tsx](src/features/tracking/finance-card.tsx), `InfoRow` ใน evidence previews |
| `dialog-02` Dialog with Icon | [help-dialog.tsx](src/components/layout/help-dialog.tsx), header ของ [otp-dialog.tsx](src/features/search/otp-dialog.tsx) |
| `dialog-05` Dialog with Password Confirmation | [otp-dialog.tsx](src/features/search/otp-dialog.tsx) ใช้ร่วมกับ [pin-input.tsx](src/components/ui/pin-input.tsx) กล่องรหัสแยก 6 ช่อง |

พื้นที่ `contracts/` ที่เตรียมไว้เดิมยังว่าง Contract types กับ fixtures ที่ใช้งานจริงใน demo ปัจจุบันอยู่ใน `src/types/` และ `src/data/` ส่วน `fixtures/erp/` เก็บคำตอบจริงของ ERP (ดู [BFF](#bff-server-และ-api))

การเปลี่ยนเป็นข้อมูลจริงต้องผ่าน [API contract](../docs/api-contract.md) และเกณฑ์ M2 ก่อน ไม่ใช้ mock credentials หรือการตรวจ PIN ใน browser กับข้อมูลลูกค้าจริง

## BFF (`server/` และ `api/`)

**สถานะ: เชื่อมของจริงแล้ว (21 ธันวาคม 2026)** ที่เก็บ state เป็น Upstash Redis ([server/redis-store.ts](server/redis-store.ts)) ส่งอีเมลหลังตอบ `202` ด้วย `waitUntil` ของ Vercel (ทำงานบน Vercel จริงแล้ว) และเรียก bridge ของ ERP ซึ่งเป็น Apps Script project แยก (ดู `bridge/README.md` ใน repository ERP) client รอ bridge นานสุด 25 วินาที (`BRIDGE_TIMEOUT_MS`) และ function รันได้ 30 วินาที (`maxDuration` ใน `vercel.json`) เพราะ bridge อ่าน ERP ปกติ 2–4 วินาที บางครั้ง 10–15 วินาที ถ้าค่า environment ขาด หรือ `TRACKING_SECRET` สั้นกว่า 32 ตัว ทุก request ตอบ `503` และ log `tracking_api_not_configured` บอกชื่อค่าที่ขาด (ไม่ log ค่า)

หน้าเว็บเลือก adapter ตอน build ด้วย `VITE_TRACKING_API` ([src/data/index.ts](src/data/index.ts)): ไม่ตั้ง = demo ใน browser ([mock-tracking-adapter.ts](src/data/mock-tracking-adapter.ts)), `http` = เรียก BFF ([http-tracking-adapter.ts](src/data/http-tracking-adapter.ts)) ซึ่ง session อยู่ใน cookie แบบ HttpOnly ที่ JavaScript อ่านไม่ได้ เก็บใน `sessionStorage` แค่เวลาหมดอายุ และเปิดไฟล์โดยดึง bytes ใหม่ทุกครั้งแล้วแสดงจาก blob URL งานจริงไม่แสดงปุ่มสลับ scenario, ลิงก์เปิดตัวอย่าง และข้อความ "ข้อมูลตัวอย่าง"

BFF ทำ 6 endpoint ตาม [API contract](../docs/api-contract.md) อยู่ origin เดียวกับหน้าเว็บ (`/api/tracking/...`):

| ไฟล์ | หน้าที่ |
|---|---|
| [server/app.ts](server/app.ts) | ตัว API ที่ไม่ผูก hosting: รับ `Request` คืน `Response`; รหัส OTP (เก็บแค่ HMAC, 10 นาที, ใช้ครั้งเดียว, ผิด 5 ครั้งใช้ไม่ได้), session cookie แบบ `HttpOnly; Secure; SameSite=Strict` 15 นาที, rate limit, ตรวจ origin, ตรวจอีเมลเจ้าของและ `accessVersion` กับ ERP ทุก request |
| [server/bridge.ts](server/bridge.ts) | client เรียก bridge ของ ERP: POST `{ payload, sig }` เซ็นด้วย HMAC-SHA256, follow redirect, แปลง error |
| [server/mailer.ts](server/mailer.ts) | ส่งอีเมล OTP ผ่าน Gmail API ด้วย refresh token ของ conradtime@ |
| [server/store.ts](server/store.ts) | interface ที่เก็บ state (OTP, session, ตัวนับ) และ `MemoryStore` สำหรับ test |
| [server/redis-store.ts](server/redis-store.ts) | `UpstashRedisStore`: ที่เก็บ state ตัวจริงบน Upstash Redis ผ่าน REST (HTTPS 1 request ต่อคำสั่ง ไม่ต้องมี connection pool) ทุก key หมดอายุเอง (`PX`), ตัวนับเพิ่มและตั้งอายุในคำสั่งเดียว (Lua) จึงไม่ค้างตลอดไป; ใส่ prefix `ct-tracking:` หน้าทุก key |
| [server/config.ts](server/config.ts) | ประกอบ API จาก environment; ขาดค่าใดก็ตอบ `503` และ log ชื่อค่าที่ขาด (ไม่ log ค่า) |
| [server/fake-bridge.ts](server/fake-bridge.ts) | bridge จำลองจาก demo fixtures แบบที่ ERP ส่งตอนนี้ สำหรับ test และ dev; `addJob` เพิ่มงานจาก `fixtures/erp/` |
| [server/erp-fixtures.ts](server/erp-fixtures.ts) | อ่าน `fixtures/erp/*.json`: คำตอบจริงของ op `job` ของ bridge ทั้ง 7 scenario ที่ ERP สร้างผ่าน flow จริงใน GAS mock (`tests/tracking-fixtures.test.js` ของ ERP) |
| [src/data/projection-check.ts](src/data/projection-check.ts) | ตรวจ snapshot ทีละ field ตาม contract (ครบ ชนิดถูก ไม่มี field เกิน ลิงก์ id ไม่ลอย timeline เรียงเวลา) ใช้ใน test ของเว็บ และ test ของ ERP เรียกใช้ด้วยเมื่อ checkout อยู่ข้างกัน ไม่อยู่ใน bundle |
| [server/dev.ts](server/dev.ts) | Vite plugin ของ `npm run dev:api`: เสิร์ฟ `/api/tracking` ด้วย BFF ตัวจริงบนของจำลอง ไม่อยู่ใน build |
| `api/tracking/**` | Vercel Functions บางๆ ที่ส่งต่อให้ [server/vercel.ts](server/vercel.ts) |

Environment ที่ตั้งใน Vercel (ห้ามใส่ใน repository) แก้ค่าแล้วต้อง Redeploy จึงมีผล:

| ชื่อ | ค่า |
|---|---|
| `TRACKING_SECRET` | สุ่มยาว 32 ตัวขึ้นไป ใช้ทำ hash ของรหัส OTP และ session token (สั้นกว่านี้ตอบ `503`) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | REST URL (https) และ token ของฐาน Upstash Redis; ถ้าเพิ่มผ่าน Vercel Marketplace จะได้ `KV_REST_API_URL`, `KV_REST_API_TOKEN` ซึ่งใช้แทนกันได้ |
| `TRACKING_STORE_PREFIX` | ไม่บังคับ; ค่าเริ่มต้น `ct-tracking:` ใช้แยก key เมื่อหลาย environment ใช้ฐานเดียวกัน (เช่น `preview:`) |
| `TRACKING_SITE_URL` | URL ของเว็บ เช่น `https://track.conradtime.com` (ปุ่มในอีเมลและ origin ที่อนุญาต) |
| `TRACKING_BRIDGE_URL`, `TRACKING_BRIDGE_SECRET` | URL `/exec` ของ bridge และ `BRIDGE_HMAC_SECRET` ค่าเดียวกับฝั่ง ERP |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` | OAuth client ใน GCP และ refresh token ที่ conradtime@ อนุญาต (scope `gmail.send`) |
| `GMAIL_FROM` | ไม่บังคับ; ค่าเริ่มต้น `Conrad Time <conradtime@daytona-group.com>` |
| `VITE_TRACKING_API` | `http` ให้หน้าเว็บเรียก `/api/tracking`; ใช้ตอน build ไม่ใช่ secret ถ้าไม่ตั้ง production จะเปิดเป็น demo |

เชื่อมต่อแล้ว (21 ธันวาคม 2026):

- Upstash Redis ต่อกับ project ของเว็บใน Vercel; ลอง `UpstashRedisStore` กับฐานทดสอบได้ด้วย `TRACKING_TEST_UPSTASH_URL=… TRACKING_TEST_UPSTASH_TOKEN=… npm run test` (ห้ามใช้ฐาน production)
- Bridge ของ ERP deploy แล้ว (web app access Anyone, เรียกได้เฉพาะ request ที่เซ็นด้วย `TRACKING_BRIDGE_SECRET`) อ่าน ERP ผ่าน Sheets API แบบ read-only
- Gmail API จาก Cloud project *CT-Tracking* ส่ง OTP ในชื่อ `conradtime@daytona-group.com` ถึง inbox จริงแล้ว
- Vercel deploy จาก repository ของเว็บ `chawasit-daytona/ConradTime-Consignment-Tracking` (ไฟล์ของ `tracking-web/` อยู่ที่ root ของ repository นั้น; `vercel.json` ตั้ง framework Vite และ rewrite หน้าเว็บที่ไม่ใช่ `/api/` ไป `index.html`) production ที่ `https://conrad-time-consignment-tracking.vercel.app` ตั้ง `VITE_TRACKING_API=http` แล้ว ส่งงานขึ้นเว็บด้วย `scripts/push-site.sh` จาก root ของ repository นี้ (ดู [ส่งขึ้นเว็บ](#ส่งขึ้นเว็บ))
- ข้อมูลที่แก้ใน ERP ขึ้นเว็บส่วนใหญ่ภายใน 5 นาที (ERP เผยแพร่ทุก 5 นาที BFF และ bridge ไม่ cache ข้อมูลงาน) ลูกค้าต้องโหลดหน้าใหม่เอง ดู `docs/consignment-flow.md` หัวข้อ 8 ใน repository ERP
- แท็บที่เปิดค้างไว้ตั้งแต่ตอน production ยังเป็น demo จะรัน build เก่าต่อ (ใส่รหัส OTP ให้เองและไม่ส่งอีเมล) ต้อง reload

ยังค้างก่อนเปิดให้ลูกค้า (ตามรายการใน `docs/consignment-flow.md` หัวข้อ 8 ของ ERP):

- ปล่อย ERP รุ่นที่ publish ขึ้น `/exec`
- ให้ OTP ที่รอยืนยันผูกกับอีเมลผู้รับและ `accessVersion`
- กำหนดนโยบายชนิดหลักฐานและโดเมนประกาศขาย
- ทำ UAT และทดสอบสแกน QR จากสัญญาที่พิมพ์จริง

วิธีตั้งค่าทีละขั้นและปัญหาที่เจอระหว่างเชื่อมต่ออยู่ในคู่มือ *Hand Book Tracking* บท U

Test อยู่ข้างไฟล์ใน `server/*.test.ts` และรันด้วย `npm run test` พร้อม test ของหน้าเว็บ

### ส่งขึ้นเว็บ

```sh
scripts/push-site.sh --dry-run   # ดูว่าเว็บจะเปลี่ยนไฟล์ไหน ไม่ push
scripts/push-site.sh             # push สิ่งที่ commit แล้วใน tracking-web/
```

รันจาก root ของ repository นี้ ต้องมี remote `site` ชี้ไป repository ของเว็บ (`git remote add site https://github.com/chawasit-daytona/ConradTime-Consignment-Tracking.git`) ทุกครั้งเป็น commit เดียวบน `main` ของเว็บที่มีไฟล์เท่ากับ `tracking-web/` ที่ commit แล้ว (ไม่รวมไฟล์ที่ `tracking-web/.gitignore` ignore) ต่อจาก `main` เดิม จึง fast-forward เสมอ ไม่ force push และไม่แตะ working tree ถ้า `tracking-web/` มีไฟล์แก้ค้างที่ยังไม่ commit script จะหยุด เพราะเว็บอาจมีไฟล์นั้นอยู่แล้ว (ครั้งแรกอัปโหลดจาก working tree) และ push โดยไม่มีไฟล์นั้นจะทำให้เว็บย้อนกลับ

### คำตอบจริงของ ERP (`fixtures/erp/`)

ไฟล์ละ scenario (`listed`, `servicing`, `selling`, `settled`, `paid`, `returned`, `reversed`) เป็น `{ ownerEmail, accessVersion, projection }` ตามที่ op `job` ของ bridge ตอบ สร้างจาก repository ERP ด้วย:

```sh
TRACKING_FIXTURES_OUT=../Tracking/tracking-web/fixtures/erp node --test tests/tracking-fixtures.test.js
```

test ของเว็บตรวจไฟล์เหล่านี้ด้วย `projectionProblems`, ส่งผ่าน BFF ทั้งเส้น (ขอรหัส → session → `GET /job`) และ render ส่วนหน้า tracking; test ของ ERP ตัวเดียวกัน (เมื่อ checkout นี้อยู่ข้าง ERP) fail เมื่อ ERP เปลี่ยนสถานะ ขั้น ข้อความ หรือ field จนไฟล์ตามไม่ทัน และบอกคำสั่งสร้างใหม่ id กับเวลาเปลี่ยนทุกครั้งที่สร้าง จึงไม่เทียบ
