# YouTube UI Hide

Chrome extension (Manifest V3) để **ẩn / hiện** một số phần giao diện YouTube gây xao nhãng.

## Tính năng (MVP)

Trong popup extension, bật công tắc để ẩn:

| Công tắc (vi / en)                   | Ẩn gì                                                          |
| ------------------------------------ | -------------------------------------------------------------- |
| **Shorts**                           | Kệ Shorts, mục Shorts ở thanh điều hướng, thẻ video Shorts     |
| **Bình luận** / Comments             | Khung bình luận dưới video                                     |
| **Video đề xuất** / Related videos   | Video đề xuất (cột bên / dưới video)                           |
| **Trang chủ** / Home feed            | Lưới video trên trang chủ                                      |
| **Thanh bên** / Sidebar              | Thanh điều hướng bên trái (guide / mini-guide)                 |
| **Màn hình kết thúc** / End screens  | Thẻ video, kênh ở cuối video và thẻ thông tin trong trình phát |
| **Trò chuyện trực tiếp** / Live chat | Trò chuyện trực tiếp / phát lại trò chuyện                     |

Công tắc tổng ở đầu popup bật/tắt toàn bộ extension mà không mất cài đặt từng mục; khi tắt, icon hiện badge **OFF**. Phím tắt mặc định: **Alt+Shift+Y** (đổi tại `chrome://extensions/shortcuts`).

Ngoài ra, công tắc **Shorts → video thường** mở mọi link `/shorts/<id>` bằng trình phát thường (`/watch?v=<id>`): cả khi mở link trực tiếp lẫn khi bấm vào Short trong YouTube. Nút Back vẫn quay về trang trước đó.

Cài đặt được lưu bằng `chrome.storage.sync` và áp dụng ngay trên tab YouTube đang mở (kể cả các tab đã mở trước khi cài / cập nhật extension, không cần reload).

## Cài đặt (Load unpacked)

1. Mở Chrome → `chrome://extensions`
2. Bật **Developer mode**
3. Chọn **Load unpacked** → trỏ tới thư mục repo này
4. Mở [YouTube](https://www.youtube.com), bấm icon extension để bật/tắt từng phần

## Phát triển

Cần Node.js 20.19+.

```bash
npm install
npm run lint       # ESLint
npm run format     # Prettier (định dạng lại code); format:check chỉ kiểm tra
npm run package    # kiểm tra manifest + tạo dist/youtube-ui-hide-v<version>.zip
npm run check      # lint + format:check + package (CI chạy các bước tương tự)
npm run icons      # tạo lại icons/*.png từ SVG trong scripts/icons.mjs (cần Playwright)
npm run store-images  # tạo ảnh cho Chrome Web Store vào store/images/ (cần Playwright, xem đầu file scripts/store-images.mjs)
```

`npm run package` báo lỗi nếu manifest hoặc popup tham chiếu tới file không tồn tại. File zip chỉ chứa những gì extension cần khi chạy và có thể upload thẳng lên Chrome Web Store. Trước khi phát hành, tăng `version` trong `manifest.json`.

## Phát hành

1. Tăng `version` trong `manifest.json` (ví dụ `1.2.0`), merge vào `main`.
2. Trên GitHub, tạo release với tag `v` + version (ví dụ `v1.2.0`) trỏ vào `main` rồi bấm **Publish**.
3. Workflow `.github/workflows/release.yml` tự chạy: kiểm tra tag khớp version trong manifest, chạy lint và định dạng, đóng gói, rồi đính kèm `youtube-ui-hide-v<version>.zip` và file `.sha256` vào release (khoảng 1 phút). Nếu tag không khớp version, workflow báo lỗi và không đính kèm gì.
4. Tải file zip từ release để upload lên Chrome Web Store.

## Cấu trúc

```
manifest.json
background/service-worker.js   # khởi tạo defaults + chèn script vào tab đang mở khi cài/cập nhật
popup/                         # UI toggle
content/
  content.js                   # gắn class lên <html> theo setting
  hide.css                     # CSS ẩn các phần UI
shared/defaults.js             # defaults + metadata toggle
icons/                         # icon16/32/48/128.png, tạo bằng scripts/icons.mjs
scripts/package.mjs            # đóng gói zip (không cần dependency)
_locales/{vi,en}/messages.json # chữ hiển thị theo ngôn ngữ (mặc định: en)
store/listing.{vi,en}.md       # nội dung trang Chrome Web Store
store/images/{vi,en}/          # ảnh chụp màn hình + ảnh quảng cáo cho Store
eslint.config.mjs
.prettierrc.json
```

## Ghi chú

- YouTube thường xuyên đổi DOM/CSS. Nếu một toggle không còn ăn, cập nhật selector trong `content/hide.css`.
- Extension chỉ chạy trên `www.youtube.com` và `m.youtube.com`.
- Yêu cầu Chrome 105+ (CSS dùng `:has()`).
- Quyền: `storage` (lưu cài đặt), `scripting` + host permission YouTube (áp dụng vào tab đã mở sẵn khi cài/cập nhật).

## Giấy phép

[MIT](LICENSE)
