# 📖 URL Shortener - Hướng Dẫn Sử Dụng (User Guide)

## 🎯 Tổng Quan

URL Shortener là một ứng dụng web hiện đại giúp bạn:
- ✅ Rút gọn các URL dài thành các liên kết ngắn, dễ nhớ
- 📊 Theo dõi analytics thực tế: số lượt click, loại thiết bị, vị trí địa lý
- ⚡ Chuyển hướng nhanh chóng (P95 latency < 50ms)
- 🔒 Bảo mật cao với mã hóa và xác thực

---

## 🚀 Bắt Đầu Nhanh (Quick Start)

### 1. Khởi động Development Server

```bash
npm run dev
```

Ứng dụng sẽ chạy tại: **http://localhost:3000**

### 2. Truy cập Trang Chính

Mở trình duyệt và vào: http://localhost:3000

Bạn sẽ thấy:
- **Tiêu đề**: "URL Shortener"
- **Form rút gọn URL**: Nơi bạn nhập URL dài
- **Hướng dẫn**: 4 bước sử dụng
- **Các tính năng**: Danh sách những gì ứng dụng có thể làm

---

## 💻 Cách Sử Dụng

### **Bước 1️⃣: Nhập URL dài vào form**

```
┌─────────────────────────────────────────────┐
│ Paste your long URL here...                 │
│ https://example.com/very/long/path/page    │
└─────────────────────────────────────────────┘
```

**Yêu cầu:**
- URL phải bắt đầu với `http://` hoặc `https://`
- Phải là URL hợp lệ
- Ví dụ:
  - ✅ `https://google.com/search?q=nodejs`
  - ✅ `http://github.com/username/repo/issues`
  - ❌ `google.com` (thiếu http://)
  - ❌ `just some text` (không phải URL)

---

### **Bước 2️⃣: (Tùy chọn) Tùy chỉnh slug**

```
┌─────────────────────────────────────────────┐
│ Custom slug (optional)                      │
│ my-awesome-project                          │
└─────────────────────────────────────────────┘
```

**Giải thích:**
- **Slug**: Phần cuối của URL rút gọn
- Nếu bỏ trống: Hệ thống tự tạo slug ngẫu nhiên (ví dụ: `aB3Xk2`)
- Nếu nhập slug tùy chỉnh: `https://yoursite.com/my-awesome-project`

**Quy tắc slug tùy chỉnh:**
- ✅ Dùng chữ cái, số và dấu gạch ngang
- ✅ Độ dài 3-50 ký tự
- ❌ Chứa khoảng trắng
- ❌ Chứa ký tự đặc biệt (#, @, %, v.v.)

---

### **Bước 3️⃣: Nhấp "Create Short URL"**

```
┌─────────────────────────────────────────────┐
│ Create Short URL                       →    │
└─────────────────────────────────────────────┘
```

Bạn sẽ thấy:
- ⏳ Loading spinner (đang xử lý)
- ✅ Kết quả thành công với:
  - Đường dẫn rút gọn
  - Nút "Copy" để sao chép
  - Link đến dashboard analytics

---

### **Bước 4️⃣: Chia sẻ & Theo dõi**

Sau khi tạo thành công:

1. **Sao chép URL rút gọn**
   - Nhấp nút "Copy"
   - URL sẽ được sao chép vào clipboard

2. **Chia sẻ liên kết**
   - Email, mạng xã hội, tin nhắn
   - Ví dụ: `https://yoursite.com/abc123`

3. **Theo dõi Analytics**
   - Nhấp "View Analytics" hoặc "Go to Dashboard"
   - Xem chi tiết từng lượt click:
     - 📊 Tổng số click
     - 📱 Loại thiết bị (Mobile/Desktop)
     - 🌍 Vị trí địa lý
     - 📈 Biểu đồ trend 7 ngày
     - 🔗 Top referrers

---

## 📊 Dashboard Analytics

### Truy cập Dashboard

Sau khi tạo URL rút gọn:
1. Nhấp link "View Analytics"
2. Hoặc vào trực tiếp: `http://localhost:3000/dashboard/[short-code]`

### Thông Tin Hiển Thị

```
┌───────────────────────────────────────────┐
│ 📊 Total Clicks           │ 1,234 clicks  │
├───────────────────────────────────────────┤
│ 👥 Unique Visitors        │ 987 visitors  │
├───────────────────────────────────────────┤
│ 🕐 Last Click             │ 2 mins ago    │
├───────────────────────────────────────────┤
│ 📱 Device Breakdown       │ Mobile: 65%   │
│                           │ Desktop: 35%  │
└───────────────────────────────────────────┘
```

### Biểu Đồ Click Theo Thời Gian

- **Đường xanh**: Tổng click
- **Đường đỏ**: Click từ mobile
- **Đường vàng**: Click từ desktop
- **Trục X**: Thời gian (giờ/ngày)
- **Trục Y**: Số lượng click

---

## ⚠️ Thông Báo Lỗi & Cách Xử Lý

### Error 1: "Invalid URL format"

**Nguyên nhân:** URL bạn nhập không hợp lệ

**Cách sửa:**
```
❌ google.com
✅ https://google.com

❌ http://
✅ https://example.com/path
```

### Error 2: "Invalid slug format"

**Nguyên nhân:** Slug chứa ký tự không cho phép

**Cách sửa:**
```
❌ my awesome link (có khoảng trắng)
✅ my-awesome-link (dùng dấu gạch ngang)

❌ my@link (có ký tự đặc biệt)
✅ my-link (chỉ dùng chữ, số, dấu gạch)

❌ ab (quá ngắn)
✅ abc (tối thiểu 3 ký tự)
```

### Error 3: "Slug already exists"

**Nguyên nhân:** Slug đã được sử dụng

**Cách sửa:**
- Chọn slug khác
- Hoặc bỏ trống để hệ thống tự tạo

### Error 4: "Internal server error"

**Nguyên nhân:** Lỗi máy chủ

**Cách sửa:**
1. Tải lại trang (Ctrl+R)
2. Thử lại sau vài giây
3. Kiểm tra console (F12) cho chi tiết lỗi

---

## 🔧 Cấu Hình & Tùy Chỉnh

### Environment Variables

Tạo file `.env.local` ở thư mục gốc:

```bash
# Base URL cho short links
NEXT_PUBLIC_BASE_URL=http://localhost:3000

# Supabase (khi ready)
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### Thay Đổi Logo/Tiêu Đề

File: `app/layout.tsx`
```tsx
export const metadata: Metadata = {
  title: 'URL Shortener', // Thay đổi tiêu đề
  description: 'Fast URL shortener with analytics',
};
```

### Thay Đổi Màu Sắc

File: `tailwind.config.js`
```js
theme: {
  extend: {
    colors: {
      // Thay đổi màu theme
      slate: { ... }
    }
  }
}
```

---

## 🧪 Testing

### Build Production

```bash
npm run build
npm run start
```

Ứng dụng sẽ chạy tại: `http://localhost:3000`

### Run Type Check

```bash
npm run type-check
```

Kiểm tra lỗi TypeScript

### Run ESLint

```bash
npm run lint
```

Kiểm tra code style

---

## 📁 Cấu Trúc Project

```
url_shortener/
├── app/
│   ├── api/v1/urls/route.ts        # API endpoint
│   ├── dashboard/[id]/page.tsx      # Analytics dashboard
│   ├── layout.tsx                   # Root layout
│   ├── page.tsx                     # Home page (form)
│   └── globals.css                  # Global styles
├── components/
│   ├── url-shorten-form.tsx         # URL form component
│   └── analytics/                   # Analytics components
├── types/
│   └── analytics.ts                 # TypeScript types
├── package.json                     # Dependencies
├── tsconfig.json                    # TypeScript config
├── next.config.js                   # Next.js config
└── tailwind.config.js               # Tailwind config
```

---

## 🎓 Ví Dụ Thực Tế

### Ví Dụ 1: Chia sẻ GitHub repo dài

**URL gốc:**
```
https://github.com/vercel/next.js/blob/canary/packages/next/src/server/lib/utils.ts
```

**Nhập vào form:**
1. Paste URL trên
2. Custom slug: `nextjs-utils`
3. Click "Create"

**Kết quả:**
```
Short URL: https://yoursite.com/nextjs-utils
Chia sẻ trên Twitter: 
  "Check out this awesome code! https://yoursite.com/nextjs-utils"
```

---

### Ví Dụ 2: Marketing campaign

**URL gốc:**
```
https://mystore.com/products/laptop?utm_source=facebook&utm_medium=ads&utm_campaign=summer2024
```

**Nhập vào form:**
1. Paste URL trên
2. Custom slug: `summer-laptop`
3. Click "Create"

**Kết quả:**
```
Short URL: https://yoursite.com/summer-laptop

Chia sẻ trên Facebook:
  "Limited time offer! https://yoursite.com/summer-laptop"

Theo dõi:
  - Dashboard cho thấy 5,000 click từ Facebook
  - 3,000 từ mobile, 2,000 từ desktop
  - 68% conversion rate
```

---

## 🆘 Hỗ Trợ & Troubleshooting

### Dev Server không khởi động

```bash
# Lỗi: Port 3000 đã được sử dụng
# Cách sửa:
npm run dev -- -p 3001

# Hoặc kill process đang chiếm port 3000
lsof -ti:3000 | xargs kill -9
npm run dev
```

### Module not found errors

```bash
# Cách sửa:
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### Build fails

```bash
# Kiểm tra lỗi TypeScript
npm run type-check

# Kiểm tra lỗi ESLint
npm run lint

# Xóa cache Next.js
rm -rf .next
npm run build
```

---

## 📚 Tham Khảo Thêm

- **Next.js Docs:** https://nextjs.org/docs
- **Tailwind CSS:** https://tailwindcss.com/docs
- **TypeScript:** https://www.typescriptlang.org/docs
- **Recharts:** https://recharts.org

---

## ✅ Checklist Cơ Bản

Trước khi deploy:

- [ ] Npm run build không lỗi
- [ ] Npm run type-check pass
- [ ] Form có thể submit
- [ ] Dashboard hiển thị analytics
- [ ] Mobile responsive (dùng DevTools)
- [ ] Supabase kết nối (production)
- [ ] Environment variables cấu hình
- [ ] HTTPS được bật (production)

---

**Chúc bạn sử dụng vui vẻ! 🎉**
