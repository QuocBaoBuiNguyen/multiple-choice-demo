# Thi trắc nghiệm — Communications

Trang web thi trắc nghiệm: mỗi lượt chọn **ngẫu nhiên 80 câu** từ ngân hàng
**500 câu** (trích từ `COMMUNICATIONS.pdf`), chấm điểm và cho xem lại đáp án đúng.

## Cấu trúc

```
web/
  index.html      # giao diện
  style.css
  app.js          # logic thi + chấm điểm (chạy ở trình duyệt)
  questions.json  # 500 câu, đáp án lấy từ chữ IN ĐẬM trong PDF
parse_pdf.py      # script trích câu hỏi từ PDF (chạy lại khi PDF đổi)
render.yaml       # cấu hình deploy Render
```

## Chạy thử ở máy

```bash
cd web
python3 -m http.server 8000
# mở http://localhost:8000
```

## Trích lại câu hỏi (nếu sửa PDF)

```bash
pip install pymupdf
python3 parse_pdf.py     # ghi lại web/questions.json
```

## Deploy lên Render (Static Site — miễn phí)

1. Đẩy thư mục này lên GitHub:
   ```bash
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```
2. Vào https://dashboard.render.com → **New +** → **Static Site**.
3. Kết nối repo vừa đẩy. Render tự đọc `render.yaml`, hoặc điền tay:
   - **Publish directory:** `web`
   - **Build command:** để trống
4. **Create Static Site** → chờ ~1 phút là có link công khai.

> Đáp án nằm trong `questions.json` tải về trình duyệt (chấm điểm phía client),
> phù hợp cho tự ôn thi. Muốn giấu đáp án thì cần thêm backend chấm điểm.
