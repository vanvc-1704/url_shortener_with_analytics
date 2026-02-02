# 📖 URL Shortener - User Guide

## 🎯 Overview

URL Shortener is a modern web application that helps you:
- ✅ Shorten long URLs into memorable short links
- 📊 Track real-time analytics: clicks, device types, geographic location
- ⚡ Lightning-fast redirects (P95 latency < 50ms)
- 🔒 Enterprise-grade security with encryption and authentication

---

## 🚀 Quick Start

### 1. Start Development Server

```bash
npm run dev
```

App will run at: **http://localhost:3000**

### 2. Open in Browser

Navigate to: http://localhost:3000

You'll see:
- **Title**: "URL Shortener"
- **Form**: Where you paste your long URL
- **Instructions**: 4-step guide
- **Features**: What the app can do

---

## 💻 How to Use

### **Step 1️⃣: Paste your long URL**

```
┌─────────────────────────────────────────────┐
│ Paste your long URL here...                 │
│ https://example.com/very/long/path/page    │
└─────────────────────────────────────────────┘
```

**Requirements:**
- URL must start with `http://` or `https://`
- Must be a valid URL
- Examples:
  - ✅ `https://google.com/search?q=nodejs`
  - ✅ `http://github.com/username/repo/issues`
  - ❌ `google.com` (missing http://)
  - ❌ `just some text` (not a URL)

---

### **Step 2️⃣: (Optional) Customize your slug**

```
┌─────────────────────────────────────────────┐
│ Custom slug (optional)                      │
│ my-awesome-project                          │
└─────────────────────────────────────────────┘
```

**Explanation:**
- **Slug**: The last part of your short URL
- If blank: System auto-generates random slug (e.g., `aB3Xk2`)
- If custom: `https://yoursite.com/my-awesome-project`

**Slug rules:**
- ✅ Use letters, numbers, and hyphens
- ✅ 3-50 characters long
- ❌ No spaces
- ❌ No special characters (#, @, %, etc.)

---

### **Step 3️⃣: Click "Create Short URL"**

```
┌─────────────────────────────────────────────┐
│ Create Short URL                       →    │
└─────────────────────────────────────────────┘
```

You'll see:
- ⏳ Loading spinner (processing)
- ✅ Success with:
  - Your short URL
  - "Copy" button
  - Link to analytics dashboard

---

### **Step 4️⃣: Share & Track**

After successful creation:

1. **Copy your short URL**
   - Click the "Copy" button
   - URL is copied to clipboard

2. **Share the link**
   - Email, social media, messages
   - Example: `https://yoursite.com/abc123`

3. **Track analytics**
   - Click "View Analytics" or "Go to Dashboard"
   - See detailed click information:
     - 📊 Total clicks
     - 📱 Device types (Mobile/Desktop)
     - 🌍 Geographic location
     - 📈 7-day trend chart
     - 🔗 Top referrers

---

## 📊 Analytics Dashboard

### Access Dashboard

After creating a short URL:
1. Click "View Analytics"
2. Or visit directly: `http://localhost:3000/dashboard/[short-code]`

### Available Information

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

### Click Trend Chart

- **Blue line**: Total clicks
- **Red line**: Mobile clicks
- **Yellow line**: Desktop clicks
- **X-axis**: Time (hours/days)
- **Y-axis**: Click count

---

## ⚠️ Error Messages & Fixes

### Error 1: "Invalid URL format"

**Cause:** Invalid URL entered

**Fix:**
```
❌ google.com
✅ https://google.com

❌ http://
✅ https://example.com/path
```

### Error 2: "Invalid slug format"

**Cause:** Slug contains invalid characters

**Fix:**
```
❌ my awesome link (spaces)
✅ my-awesome-link (use hyphens)

❌ my@link (special chars)
✅ my-link (letters, numbers, hyphens only)

❌ ab (too short)
✅ abc (minimum 3 characters)
```

### Error 3: "Slug already exists"

**Cause:** Slug is already taken

**Fix:**
- Choose a different slug
- Or leave blank to auto-generate

### Error 4: "Internal server error"

**Cause:** Server error

**Fix:**
1. Refresh page (Ctrl+R)
2. Try again after a few seconds
3. Check console (F12) for details

---

## 🔧 Configuration & Customization

### Environment Variables

Create `.env.local` in project root:

```bash
# Base URL for short links
NEXT_PUBLIC_BASE_URL=http://localhost:3000

# Supabase (when ready)
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### Change Title/Logo

File: `app/layout.tsx`
```tsx
export const metadata: Metadata = {
  title: 'URL Shortener', // Change here
  description: 'Fast URL shortener with analytics',
};
```

### Change Colors

File: `tailwind.config.js`
```js
theme: {
  extend: {
    colors: {
      // Customize colors
      slate: { ... }
    }
  }
}
```

---

## 🧪 Testing

### Build for Production

```bash
npm run build
npm run start
```

App will run at: `http://localhost:3000`

### Type Check

```bash
npm run type-check
```

Verify TypeScript types

### Lint Code

```bash
npm run lint
```

Check code style

---

## 📁 Project Structure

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

## 🎓 Real-World Examples

### Example 1: Share GitHub repository

**Original URL:**
```
https://github.com/vercel/next.js/blob/canary/packages/next/src/server/lib/utils.ts
```

**In form:**
1. Paste the URL above
2. Custom slug: `nextjs-utils`
3. Click "Create"

**Result:**
```
Short URL: https://yoursite.com/nextjs-utils
Share on Twitter:
  "Check out this awesome code! https://yoursite.com/nextjs-utils"
```

---

### Example 2: Marketing campaign

**Original URL:**
```
https://mystore.com/products/laptop?utm_source=facebook&utm_medium=ads&utm_campaign=summer2024
```

**In form:**
1. Paste the URL above
2. Custom slug: `summer-laptop`
3. Click "Create"

**Result:**
```
Short URL: https://yoursite.com/summer-laptop

Share on Facebook:
  "Limited time offer! https://yoursite.com/summer-laptop"

Track in Dashboard:
  - 5,000 clicks from Facebook
  - 3,000 from mobile, 2,000 from desktop
  - 68% conversion rate
```

---

## 🆘 Troubleshooting

### Dev server won't start

```bash
# Error: Port 3000 already in use
# Fix:
npm run dev -- -p 3001

# Or kill the process
lsof -ti:3000 | xargs kill -9
npm run dev
```

### Module not found errors

```bash
# Fix:
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### Build fails

```bash
# Check TypeScript errors
npm run type-check

# Check ESLint issues
npm run lint

# Clear Next.js cache
rm -rf .next
npm run build
```

---

## 📚 References

- **Next.js Docs:** https://nextjs.org/docs
- **Tailwind CSS:** https://tailwindcss.com/docs
- **TypeScript:** https://www.typescriptlang.org/docs
- **Recharts:** https://recharts.org

---

## ✅ Pre-Deployment Checklist

Before going live:

- [ ] `npm run build` succeeds
- [ ] `npm run type-check` passes
- [ ] Form can be submitted
- [ ] Dashboard shows analytics
- [ ] Mobile responsive (test DevTools)
- [ ] Supabase connected (production)
- [ ] Environment variables configured
- [ ] HTTPS enabled (production)

---

**Happy shortening! 🎉**
