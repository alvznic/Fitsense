# FitSense Google OAuth: Transition from Testing to Production Guide

This guide explains how to switch Google OAuth in Google Cloud Console from **Testing** to **In Production (Publish App)** so **any user in the world** can sign in to FitSense (both Web and Mobile) without having to be manually added to the "Test users" list.

---

## 1. Why is this required?

| Status | Who can sign in? | Requirements |
| :--- | :--- | :--- |
| **Testing** | Only users explicitly added to **Test users** (max 100) | None. Fast setup for local development. |
| **In Production** | **Anyone** with a Google account | Custom domain, Privacy Policy link, and completed Branding page. |

### Why `fitsenseweb.vercel.app` cannot be published directly:
Google restricts public shared hosting subdomains (`*.vercel.app`, `*.herokuapp.com`, `*.github.io`) on the OAuth consent screen with the error:
> `Invalid domain: must be a top private domain`

Google requires you to own a top private domain (e.g., `fitsense.site`, `fitsense.app`, `fitsense.com`) before allowing public logins to prevent phishing.

---

## 2. Step-by-Step Instructions

### Step 1: Get a Custom Domain & Connect to Vercel

1. **Purchase or register a domain**:
   - You can buy a low-cost domain (\$1–\$3/year) from providers like **Namecheap**, **Cloudflare Registrar**, or **Porkbun** (e.g. `fitsense.site`, `fitsense.online`, or `fitsense-app.com`).
2. **Connect it to Vercel**:
   - Go to your [Vercel Dashboard](https://vercel.com/dashboard) and open the `dataset-studio` project.
   - Navigate to **Settings** $\rightarrow$ **Domains**.
   - Enter your domain (e.g. `fitsense.site`) and click **Add**.
   - Follow Vercel's instructions to add the DNS records (`CNAME` or `A` record) in your domain registrar's DNS management page.
   - Vercel automatically provisions free SSL (`https://`).

---

### Step 2: Add a Privacy Policy Page to the Web App

Google requires an active Privacy Policy URL before allowing an OAuth app to go into production.

Add a `/privacy` route to your web application (or create a simple `privacy.html` in your public folder) containing basic terms:

```markdown
# Privacy Policy for FitSense

Last updated: [Date]

FitSense ("we", "our", or "us") respects your privacy. 
When you sign in using Google Sign-In, we request access only to your basic public profile information:
- Your name
- Your email address
- Your profile picture

### How we use this information:
1. To authenticate your identity and create your FitSense user profile.
2. To associate your workout progress and AI posture analysis sessions with your account.

We do NOT sell, rent, or share your personal information with third parties.
For questions, contact: vladimaizumi@gmail.com
```

Once deployed, your privacy policy will be accessible at:
`https://yourdomain.com/privacy`

---

### Step 3: Configure the Branding Page in Google Cloud Console

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Select your project: **`fitsense-500610`**.
3. In the left menu, select **Google Auth Platform** (or **APIs & Services** $\rightarrow$ **OAuth consent screen**).
4. Click on **Branding** tab:
   - **App Name**: `FitSense`
   - **User support email**: Select `vladimaizumi@gmail.com`
   - **Application home page**: `https://yourdomain.com`
   - **Application privacy policy link**: `https://yourdomain.com/privacy`
   - *(Optional)* Application terms of service link: `https://yourdomain.com/terms`
5. Scroll down to **Authorized domains**:
   - Click **+ Add domain**
   - Type your domain: `yourdomain.com` *(Note: Do NOT include `https://` or `www` here, e.g. `fitsense.site`)*.
6. **Developer contact information**: `vladimaizumi@gmail.com`
7. Click **Save** at the bottom.

---

### Step 4: Publish the App to Production

1. Click on the **Audience** tab in the left menu.
2. Under **Publishing status**, the **Publish app** button will now be active (no longer greyed out).
3. Click **Publish app** and confirm in the dialog.

> [!NOTE]
> **Instant Approval (No Google Verification Delay)**:
> FitSense only requests non-sensitive identity scopes (`openid`, `email`, `profile`). Google **does not require an app audit or review** for these basic scopes. Your app is published **immediately**!

---

### Step 5: Update the Web Client ID

To allow the web app to initiate Google logins from the new domain:

1. Click **Clients** on the left menu (or **Credentials**).
2. Click your **Web application** client ID (`54139438380-o3vi4n5g9m2frpj2b67ps1qm647t3je8.apps.googleusercontent.com`).
3. Under **Authorized JavaScript origins**, click **+ ADD URI**:
   - Add: `https://yourdomain.com`
4. Under **Authorized redirect URIs**, click **+ ADD URI**:
   - Add: `https://yourdomain.com`
5. Click **Save**.

---

## 3. Keystore & SHA-1 Reference Sheet

For mobile login to work seamlessly, Google Cloud Console must have Android Client IDs matching the keystore signatures:

| Environment | Purpose | Keystore Location | SHA-1 Fingerprint |
| :--- | :--- | :--- | :--- |
| **Local Debug (Project)** | Running `./gradlew assembleDebug` | `apps/frontend/android/app/debug.keystore` | `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` |
| **Local Debug (PC Global)** | Running `npx expo run:android` / default SDK | `C:\Users\own\.android\debug.keystore` | `76:97:8D:84:26:9E:12:DA:37:25:61:F9:E2:64:18:F2:AE:82:C0:92` |
| **Production Release APK** | Running `./gradlew assembleRelease` / final APK | `apps/frontend/android/app/release.keystore` | `64:FB:15:45:70:62:05:C3:04:BF:D0:BD:71:17:A1:4C:3F:AF:CF:93` |

Package Name for all Android clients:
```text
com.dreifinity0x.fitsense
```

