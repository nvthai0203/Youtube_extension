# Nội dung trang Chrome Web Store (tiếng Việt)

Văn bản để dán vào Chrome Web Store Developer Dashboard. Ô "Detailed description" của Store chỉ nhận văn bản thuần (không Markdown), nên phần mô tả nằm trong khối code bên dưới để copy nguyên văn.

Cập nhật file này (và bản tiếng Anh `listing.en.md`) khi thêm hoặc bỏ tính năng.

## Mô tả ngắn

Lấy từ `extDescription` trong `_locales/vi/messages.json` (tối đa 132 ký tự, `npm run package` kiểm tra):

> Ẩn Shorts, bình luận, video đề xuất, trang chủ, thanh bên, màn hình kết thúc, trò chuyện trực tiếp. Xem Shorts như video thường.

## Mô tả chi tiết

```text
YouTube UI Hide giúp bạn xem YouTube tập trung hơn bằng cách ẩn những phần giao diện dễ gây xao nhãng. Mỗi phần có một công tắc riêng trong popup: bật là ẩn ngay, tắt là hiện lại, không cần tải lại trang.

NHỮNG GÌ BẠN CÓ THỂ ẨN
• Shorts: kệ Shorts trên trang chủ và trang tìm kiếm, mục Shorts ở thanh điều hướng, các thẻ video Shorts
• Bình luận: khung bình luận dưới video
• Video đề xuất: danh sách video đề xuất bên cạnh hoặc bên dưới video đang xem
• Trang chủ: lưới video đề xuất trên trang chủ
• Thanh bên: thanh điều hướng bên trái
• Màn hình kết thúc: các thẻ video, kênh hiện ở cuối video và thẻ thông tin trong trình phát
• Trò chuyện trực tiếp: khung trò chuyện trực tiếp và phát lại trò chuyện

XEM SHORTS NHƯ VIDEO THƯỜNG
Bật "Shorts → video thường" để mọi link Shorts được mở bằng trình phát video quen thuộc, với thanh tua, chỉnh tốc độ và chế độ rạp hát. Áp dụng cả khi bạn bấm vào một Short ngay trong YouTube lẫn khi mở link Short được chia sẻ. Nút Back vẫn đưa bạn về trang trước đó.

BẬT/TẮT NHANH
• Công tắc tổng ở đầu popup tạm tắt toàn bộ extension mà vẫn giữ cài đặt của từng mục.
• Phím tắt Alt+Shift+Y để bật/tắt nhanh (đổi được tại chrome://extensions/shortcuts).
• Khi đang tắt, biểu tượng extension hiện chữ OFF để bạn dễ nhận biết.

TIỆN LỢI
• Thay đổi được áp dụng ngay trên mọi tab YouTube đang mở.
• Cài đặt được đồng bộ giữa các máy khi bạn bật đồng bộ Chrome.
• Hoạt động trên www.youtube.com và m.youtube.com.
• Ẩn giao diện bằng CSS nên rất nhẹ.
• Giao diện tiếng Việt và tiếng Anh, tự theo ngôn ngữ của Chrome.

QUYỀN RIÊNG TƯ
Extension không thu thập, không lưu và không gửi đi bất kỳ dữ liệu cá nhân hay lịch sử xem nào. Chỉ các lựa chọn bật/tắt của bạn được lưu trong bộ nhớ của Chrome. Không có máy chủ, không theo dõi, không quảng cáo.

MÃ NGUỒN MỞ
Mã nguồn công khai theo giấy phép MIT: https://github.com/nvthai0203/Youtube_extension

LƯU Ý
YouTube thường xuyên thay đổi giao diện. Nếu một mục không còn ẩn được, hãy báo lỗi tại trang GitHub ở trên để được cập nhật.

YouTube UI Hide là extension độc lập, không liên kết, không được tài trợ hay chứng thực bởi YouTube hoặc Google LLC.
```

## Tab "Privacy practices"

### Single purpose (mục đích duy nhất)

```text
Tùy chỉnh giao diện YouTube để giảm xao nhãng: ẩn các phần người dùng chọn (Shorts, bình luận, video đề xuất, trang chủ, thanh bên, màn hình kết thúc, trò chuyện trực tiếp) và mở Shorts bằng trình phát video thường.
```

### Permission justification (lý do dùng quyền)

| Quyền                                              | Lý do                                                                                                                                                                   |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                                          | Lưu các lựa chọn bật/tắt của người dùng và đồng bộ giữa các máy qua `chrome.storage.sync`.                                                                              |
| `scripting`                                        | Khi cài đặt hoặc cập nhật extension, chèn CSS và script vào các tab YouTube đã mở sẵn, để cài đặt có hiệu lực ngay mà không cần tải lại trang.                          |
| Host permission `www.youtube.com`, `m.youtube.com` | Chạy content script trên YouTube để ẩn các phần giao diện người dùng đã chọn và chuyển link Shorts sang trình phát thường. Extension không truy cập trang web nào khác. |

### Remote code

```text
Không. Toàn bộ mã nằm trong gói extension; không tải hay thực thi mã từ xa.
```

### Data usage

- Không thu thập loại dữ liệu nào trong danh sách của Store. Để trống tất cả các ô.
- Đánh dấu cả ba cam kết: không bán dữ liệu cho bên thứ ba; không dùng hoặc chuyển dữ liệu cho mục đích không liên quan đến chức năng chính; không dùng dữ liệu để xác định khả năng tín dụng hay cho vay.

## Hình ảnh cần chuẩn bị

Đã có sẵn trong `store/images/vi/` (bản tiếng Anh ở `store/images/en/`), tạo lại bằng `npm run store-images`:

- Ảnh chụp màn hình 1280×800, PNG 24-bit (theo thứ tự upload):
  1. `1-hide.png`: ẩn các phần gây xao nhãng
  2. `2-shorts.png`: xem Shorts như video thường
  3. `3-pause.png`: công tắc tổng và phím tắt
  4. `4-private.png`: quyền riêng tư
- Ảnh quảng cáo nhỏ 440×280: `promo-440x280.png`
- Icon 128×128: `icons/icon128.png`

Ảnh dùng popup thật của extension. Nếu muốn, bạn có thể thêm 1 ảnh chụp YouTube thật trước/sau khi ẩn (tối đa 5 ảnh).
