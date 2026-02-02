# 🧪 Testing the URL Shortener - Complete Guide

## ✅ Vừa Cập Nhật

Tôi vừa cập nhật form component để hiển thị **thông báo rõ ràng** khi:
- ✅ URL rút gọn thành công
- ❌ Có lỗi xảy ra

### Các Thay Đổi:

1. **Toast Notification** - Thông báo popup ở góc trên phải
2. **Success Message** - "✓ Success! Your short URL has been created"
3. **Error Message** - Hiển thị lỗi chi tiết
4. **Auto-dismiss** - Tự động biến mất sau 5 giây

---

## 🚀 Cách Test

### 1. Khởi Động Dev Server

```bash
npm run dev
```

Chờ thấy: `✓ Ready in XXXms`

### 2. Mở Trình Duyệt

Vào: **http://localhost:3000**

### 3. Test Thành Công

**Form Input:**
```
Original URL: https://github.com/vercel/next.js
Custom Slug: (để trống - auto-generate)
```

**Bấp:** "Create Short URL"

**Kết Quả Mong Đợi:**
```
┌─────────────────────────────────────────────┐
│ ✓ Success!                                  │
│ Your short URL has been created.            │
│ Scroll down to view it.                     │
└─────────────────────────────────────────────┘
```

Rồi bên dưới form sẽ hiển thị:
- 🔗 **Shortened URL**: `http://localhost:3000/abc123` (random code)
- 📋 **Original URL**: `https://github.com/vercel/next.js`
- 📊 **Button**: "Analytics Dashboard" link
- 📊 **Stats**: Slug, ID, Status

---

## 🔍 Test Các Tình Huống

### Test 1: URL Hợp Lệ + Slug Tùy Chỉnh

**Input:**
```
Original URL: https://google.com/search?q=nodejs
Custom Slug: nodejs-search
```

**Expected:**
- ✅ Toast: "Success!"
- Short URL: `http://localhost:3000/nodejs-search`
- Analytics link hoạt động

---

### Test 2: URL Hợp Lệ + Auto-Generate Slug

**Input:**
```
Original URL: https://github.com
Custom Slug: (để trống)
```

**Expected:**
- ✅ Toast: "Success!"
- Short URL: `http://localhost:3000/abc123` (random 6 characters)

---

### Test 3: URL Không Hợp Lệ

**Input:**
```
Original URL: not-a-valid-url
Custom Slug: test
```

**Expected:**
- ❌ Toast: "Error"
- Error message: "Invalid URL format. Please enter a valid URL starting with http:// or https://"
- Form không submit

---

### Test 4: Slug Quá Ngắn

**Input:**
```
Original URL: https://google.com
Custom Slug: ab (chỉ 2 ký tự)
```

**Expected:**
- ✅ Nhập được, tự động convert thành slug hợp lệ (lọc ký tự)

---

### Test 5: Slug với Ký Tự Không Hợp Lệ

**Input:**
```
Original URL: https://google.com
Custom Slug: my@awesome#link (có @ và #)
```

**Expected:**
- ✅ Tự động lọc: `myawesomelink`
- Form sẽ convert thành dạng hợp lệ

---

## 📱 Test Copy to Clipboard

Sau khi tạo URL thành công:

1. Bấp button "**Copy**" (bên cạnh short URL)
2. Mong đợi:
   - Button thay đổi: `Copy` → `✓ Copied`
   - Short URL được sao chép vào clipboard
   - Sau 2 giây, button quay lại "Copy"

**Verify:**
- Paste (Ctrl+V) ở nơi khác xem URL có đúng không

---

## 🎯 Test Analytics Dashboard Link

Sau khi tạo URL:

1. Bấp "📊 **Analytics Dashboard →**" button
2. Mong đợi:
   - Chuyển hướng đến `/dashboard/[id]`
   - Hiển thị stats cards (Clicks, Unique, Last Click, Device)
   - Biểu đồ charts
   - Loading skeleton

---

## 📊 Test Notification Toast

### Positioning
- Notification xuất hiện ở **góc trên phải** màn hình
- Fixed position (luôn visible dù scroll)
- Z-index cao (trên tất cả elements)

### Styles
- **Success**: Green border + green text
- **Error**: Red border + red text
- **Icon**: ✓ (success) hoặc ⚠️ (error)

### Auto-Dismiss
- Success toast: Tự động biến sau 5 giây
- Error toast: Cũng tự động biến sau 5 giây
- Click ngoài: Không ảnh hưởng (notification tự dismiss)

---

## 🔧 Debug Mode

Nếu có vấn đề, mở **DevTools** (F12):

### Check 1: Console Tab
Tìm logs:
```
POST /api/v1/urls
Response status: 201
Response data: {...}
```

### Check 2: Network Tab
1. Mở DevTools → Network tab
2. Bấp "Create Short URL"
3. Tìm request `urls` → click xem:
   - **Request body**: `{ original_url: "...", custom_slug: "..." }`
   - **Response status**: `201 Created` (success) hoặc `400 Bad Request` (error)
   - **Response body**: URL data hoặc error message

### Check 3: Check Form State
Trong DevTools Console, gõ:
```javascript
// Check localStorage (nếu có)
localStorage.getItem('lastUrl')

// Check network response
fetch('/api/v1/urls', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    original_url: 'https://google.com',
  })
}).then(r => r.json()).then(console.log)
```

---

## 📸 Expected Visual Layout

```
┌────────────────────────────────────────────────────────┐
│  ✓ Success! [Toast - top right]                        │
│  Your short URL has been created.                      │
│  Scroll down to view it.                               │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│ ✂️ Create Your Short URL                              │
│                                                         │
│ Original URL *                                          │
│ [https://example.com/very/long/url_____________]      │
│ Enter the full URL you want to shorten                │
│                                                         │
│ Custom Slug (Optional)                                 │
│ [short.url/my-link___________________________]         │
│ Leave empty for auto-generated slug                   │
│                                                         │
│ [Create Short URL] button                             │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│ ✓ Success! 🎉                                         │
│                                                         │
│ Your Shortened URL                                     │
│ [http://localhost:3000/my-link____] [Copy] ✓ Copied  │
│                                                         │
│ Original URL                                           │
│ [https://example.com/very/long/url___________________]│
│                                                         │
│ View Analytics                                         │
│ [📊 Analytics Dashboard →] button                     │
│                                                         │
│ Slug: my-link | ID: url_abc123 | Status: Active ✓    │
└────────────────────────────────────────────────────────┘
```

---

## ✅ Checklist Test

- [ ] **Test 1**: Success case (valid URL)
- [ ] **Test 2**: Success with custom slug
- [ ] **Test 3**: Success with auto-generated slug
- [ ] **Test 4**: Error case (invalid URL)
- [ ] **Test 5**: Error case (invalid slug)
- [ ] **Test 6**: Copy button works
- [ ] **Test 7**: Analytics link works
- [ ] **Test 8**: Toast notification appears
- [ ] **Test 9**: Toast auto-dismisses
- [ ] **Test 10**: Mobile responsive
- [ ] **Test 11**: Console no errors
- [ ] **Test 12**: Network requests look good

---

## 🐛 Troubleshooting

### Problem: Notification không xuất hiện

**Solution:**
1. Mở DevTools → Console
2. Kiểm tra có error không
3. Check Network tab xem API response có 201 status không

### Problem: Form không submit

**Solution:**
1. Kiểm tra URL format (phải có `http://` hoặc `https://`)
2. Kiểm tra "Create Short URL" button disabled chưa
3. Console xem có error không

### Problem: Copy button không hoạt động

**Solution:**
1. Chỉ hoạt động trên `https://` hoặc `localhost`
2. Mở DevTools → Console xem lỗi
3. Thử copy trực tiếp từ text input

---

## 📝 Test Report Template

```markdown
## Test Results - [Date]

### Environment
- Browser: Chrome/Firefox/Safari
- OS: Windows/Mac/Linux
- Server: http://localhost:3000

### Test Cases
- [ ] Test 1 (Success): ✅ PASS / ❌ FAIL
- [ ] Test 2 (Custom slug): ✅ PASS / ❌ FAIL
- [ ] Test 3 (Auto-generate): ✅ PASS / ❌ FAIL
- [ ] Test 4 (Invalid URL): ✅ PASS / ❌ FAIL
- [ ] Test 5 (Copy button): ✅ PASS / ❌ FAIL

### Issues Found
- Issue 1: ...
- Issue 2: ...

### Notes
- ...
```

---

## 🎉 Ready to Test!

```bash
# Terminal 1: Run dev server
npm run dev

# Browser: Visit http://localhost:3000
# Start testing!
```

Happy testing! 🚀
