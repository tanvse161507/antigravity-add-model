# antigravity-add-model

[English](README.md) | **Tiếng Việt**

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D%2022.13-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-v2.3.0-informational.svg)](#điểm-mới-nổi-bật-ở-phiên-bản-v230)

**`antigravity-add-model`** là tiện ích mở rộng mã nguồn mở giúp thêm model tuỳ chỉnh (OpenAI/Anthropic-compatible API, local LLM như Ollama/LM Studio, hoặc cầu nối Web không tốn phí API) vào **Antigravity Desktop** và **Antigravity IDE** thông qua proxy cục bộ và cơ chế định tuyến thông minh.

```mermaid
flowchart LR
    Client["Antigravity Desktop / IDE<br/>(Settings, Models, Usage, Subagents)"] --> Proxy["Local Proxy<br/>(Routing, Aliases, Overflow, Pools)"]
    Proxy --> BuiltIn["Built-in Google Models"]
    Proxy --> External["External APIs & Local LLM<br/>(OpenAI, Anthropic, Ollama, LM Studio...)"]
    Proxy --> Bridge["Google Gemini Web 0-Token Bridge<br/>(127.0.0.1:8781)"]
    Proxy --> Dashboard["Optional Gateway Dashboard<br/>(127.0.0.1:51001)"]
```

---

## Điểm mới nổi bật ở phiên bản v2.3.0

* **Hỗ trợ Antigravity Desktop 2.43.1+:** Tương thích tốt khi giao diện tách màn hình **`Settings → Models`** và **`Usage`**, đồng thời hỗ trợ môi trường đa ngôn ngữ (bao gồm giao diện tiếng Việt và tiếng Trung).
* **Preset `Google Gemini Web (0-Token Bridge)` + `Dò cục bộ / Discover local`:** Tích hợp sẵn cấu hình cho endpoint `http://127.0.0.1:8781/v1/chat/completions` (không yêu cầu API key). Nút **Dò cục bộ / Discover local** tự động nhận diện cổng `8781` từ dự án [`tanvse161507/gemini-web-mcp-bridge`](https://github.com/tanvse161507/gemini-web-mcp-bridge) (`v0.2.0+`).
* **Chuyển nhanh ngôn ngữ `EN / VI`:** Chuyển đổi ngôn ngữ trực tiếp giữa tiếng Anh và tiếng Việt ngay trong bảng **Custom Models / Mô hình tuỳ chỉnh**.
* **Công cụ kiểm tra & vá nhanh trên Windows (`windows-doctor.cmd`):** Chạy `npm run win:doctor` hoặc `npm run win:repatch` để kiểm tra nhanh tình trạng bản vá sau mỗi lần Antigravity tự cập nhật trên Windows.

---

## Lưu ý điều khoản sử dụng

* Đây là tiện ích bổ trợ **không chính thức (unofficial addon)**, không thuộc sở hữu hay bảo trợ chính thức của Google hoặc nhà phát triển Antigravity. Bạn sử dụng và **tự chịu rủi ro** liên quan đến điều khoản dịch vụ của các nhà cung cấp bên thứ ba.
* API key của bạn được lưu trữ cục bộ và mã hoá bằng **`safeStorage`** của hệ điều hành hoặc **`AES-256-GCM`**.
* Dự án **không** thu thập, gửi ra ngoài hay đánh cắp token đăng nhập cá nhân của bạn.

---

## Hướng dẫn cài đặt từng bước

### 1. Yêu cầu hệ thống

* **Git**
* **Node.js `>= 22.13`**
* **Antigravity Desktop** (`2.40–2.43.1+`) hoặc **Antigravity IDE** (`2.5.5–2.10.0`)

### 2. Tải mã nguồn và build

Mở terminal (ưu tiên PowerShell hoặc CMD trên Windows; Terminal trên macOS/Linux) và chạy:

```bash
git clone https://github.com/tanvse161507/antigravity-add-model.git
cd antigravity-add-model
npm ci --ignore-scripts
npm run build
```

### 3. Kiểm tra an toàn và triển khai

Luôn chạy chế độ kiểm tra `--check` trước khi áp dụng thay đổi để xem trước đường dẫn và trạng thái hệ thống:

* **Kiểm tra an toàn trước khi triển khai:**
  ```bash
  node scripts/deploy.mjs --check
  ```
* **Triển khai cho Antigravity Desktop (Windows / macOS / Linux):**
  ```bash
  node scripts/deploy.mjs
  ```
  *(Trên Windows PowerShell, bạn cũng có thể chạy script `.\deploy.ps1`.)*

* **Dành cho Antigravity IDE:**
  ```bash
  npm run ide:check
  npm run ide:apply
  npm run proxy:start -- --open
  npm run ide:launch
  ```

---

## Kết nối Google Gemini Web (0-Token Bridge) trong 3 bước

1. **Cài đặt và khởi chạy bridge:** Tải và chạy dự án [`tanvse161507/gemini-web-mcp-bridge`](https://github.com/tanvse161507/gemini-web-mcp-bridge) phiên bản **`v0.2.0+`** để lắng nghe tại `http://127.0.0.1:8781/v1/chat/completions`.
2. **Dò dịch vụ cục bộ:** Mở bảng **Custom Models / Mô hình tuỳ chỉnh** trong Antigravity, chọn preset **`Google Gemini Web (0-Token Bridge)`** (không cần API key) và bấm **Dò cục bộ / Discover local** để tự nhận cổng `8781`.
3. **Chọn model sử dụng:** Chọn một trong các model được hỗ trợ như `gemini-web-auto`, `gemini-web-4-high`, `gemini-web-helium`, `gemini-web-neon`, hoặc `gemini-web-fast` và bắt đầu dùng.

---

## Các tính năng nâng cao

* **Subagent routing (`subagentTypeMap`, `subagentTierMap`, `modelAliases`):** Điều hướng từng loại subagent, tầng hiệu năng (`tier`) hoặc tên bí danh (`alias`) tới model gốc hoặc model tuỳ chỉnh phù hợp với từng tác vụ.
* **`nativeOverflowModel`:** Tự động chuyển hướng sang model dự phòng khi gặp tình trạng quá tải hoặc vượt giới hạn ngữ cảnh/quota trên model chính.
* **Google Account Pools:** Quản lý và luân chuyển nhiều tài khoản Google để tối ưu tính ổn định khi sử dụng các model tích hợp sẵn.
* **Optional Web Gateway Dashboard (`127.0.0.1:51001`):** Giao diện web tuỳ chọn chạy tại `http://127.0.0.1:51001` để theo dõi trạng thái proxy, cấu hình định tuyến và nhật ký hoạt động.

---

## Khắc phục sự cố nhanh trên Windows

Khi Antigravity tự cập nhật trên Windows, bản vá có thể bị ghi đè. Hãy xử lý theo thứ tự sau:

1. **Kiểm tra trạng thái bản vá:**
   ```bat
   windows-doctor.cmd
   ```
   hoặc:
   ```bash
   npm run win:doctor
   ```
2. **Áp dụng lại bản vá sau cập nhật:**
   ```bash
   npm run win:repatch
   ```
3. **Khôi phục về trạng thái gốc khi cần:**
   ```bash
   npm run patch:restore
   ```

---

## Giấy phép & Ghi công

* Dự án được phát hành theo giấy phép **Apache License 2.0** (xem chi tiết tại tệp `LICENSE`).
* **Ghi công tác giả gốc:** Dựa trên mã nguồn gốc **[vahapogut/antigravity-add-model](https://github.com/vahapogut/antigravity-add-model)** và các thành phần giấy phép **MIT** của Gateway từ **`12errh/antigravity-proxy`**.
* **Bản nâng cấp & Việt hoá:** Phát triển tiếp các tính năng mới và tài liệu tiếng Việt bởi **[tanvse161507](https://github.com/tanvse161507)**.
