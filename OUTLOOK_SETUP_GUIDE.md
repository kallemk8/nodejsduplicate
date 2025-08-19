# 🎯 Complete Outlook Calendar Integration Setup Guide

## 📋 **Phase 1: Azure Portal Configuration**

### **Step 1: Access Azure Portal**

1. Go to [Azure Portal](https://portal.azure.com)
2. Sign in with your Microsoft account
3. Navigate to **Azure Active Directory**

### **Step 2: Create/Find App Registration**

1. Click **App registrations** in the left menu
2. If you don't have an app yet:
   - Click **+ New registration**
   - Name: `Calendit.ai Outlook Integration`
   - Supported account types: **Single tenant**
   - Redirect URI: `Web` → `http://localhost:3000/auth/outlook/callback`
   - Click **Register**

### **Step 3: Configure Delegated Permissions (CRITICAL)**

1. In your app registration, click **API permissions**
2. Click **+ Add a permission**
3. Select **Microsoft Graph**
4. Choose **Delegated permissions** (NOT Application permissions)
5. Add these permissions:
   ```
   ✅ Calendars.ReadWrite
   ✅ User.Read
   ✅ Mail.Send
   ✅ offline_access
   ```
6. Click **Add permissions**
7. **IMPORTANT**: Click **Grant admin consent for [Your Organization]**
8. Click **Yes** to confirm
9. Verify all permissions show **✅ Granted**

### **Step 4: Create Client Secret**

1. Click **Certificates & secrets**
2. Click **+ New client secret**
3. Description: `Calendit.ai Outlook Integration`
4. Expires: **24 months** (recommended)
5. Click **Add**
6. **IMPORTANT**: Copy the secret value immediately (you can't see it again)

### **Step 5: Configure Authentication**

1. Click **Authentication**
2. Under **Redirect URIs**, ensure you have:
   - `http://localhost:3000/auth/outlook/callback` (development)
   - `https://your-domain.com/auth/outlook/callback` (production)
3. Under **Implicit grant and hybrid flows**, check:
   - ✅ **Access tokens**
   - ✅ **ID tokens**
4. Click **Save**

### **Step 6: Collect Your Credentials**

From the **Overview** page, copy:

- **Application (client) ID** → Use as `OUTLOOK_CLIENT_ID`
- **Directory (tenant) ID** → Use as `OUTLOOK_TENANT_ID`
- **Client secret** (from step 4) → Use as `OUTLOOK_CLIENT_SECRET`

---

## 🔧 **Phase 2: Environment Configuration**

### **Step 1: Add Environment Variables**

Add to your `.env` file:

```bash
# Outlook Calendar Integration
OUTLOOK_CLIENT_ID=your_application_client_id_here
OUTLOOK_CLIENT_SECRET=your_client_secret_here
OUTLOOK_TENANT_ID=your_directory_tenant_id_here
OUTLOOK_REDIRECT_URI=http://localhost:3000/auth/outlook/callback
```

### **Step 2: Add Route to Your App**

In your main app.js or server.js, add:

```javascript
// Add Outlook auth routes
const outlookAuthRoutes = require("./src/routes/outlookAuth");
app.use("/auth/outlook", outlookAuthRoutes);
```

---

## 🚀 **Phase 3: Testing & Verification**

### **Step 1: Test Configuration**

```bash
node test/test-outlook-setup.js
```

### **Step 2: Start Your Server**

```bash
npm run dev
```

### **Step 3: Complete Authorization**

1. Visit: `http://localhost:3000/auth/outlook/authorize`
2. Sign in with your Microsoft account
3. Grant the requested permissions
4. You'll be redirected back with success confirmation

### **Step 4: Test Calendar Access**

```bash
# Test API access
curl http://localhost:3000/auth/outlook/test

# Create test meeting
curl -X POST http://localhost:3000/auth/outlook/test-meeting
```

---

## 📧 **Phase 4: Integration with Email Service**

### **Update Your EmailService**

Replace the import in your emailService.js:

```javascript
// Replace this line:
const OutlookFirstCalendarService = require("./outlookCalendarService-production");

// With this:
const OutlookFirstCalendarService = require("./outlookDelegatedCalendarService");
```

---

## 🎯 **What This Achieves**

### **Before (Current)**

- ✅ ICS calendar attachments (works immediately)
- ❌ No direct Outlook calendar integration
- ❌ Attendees must manually add to calendar

### **After (With Delegated Permissions)**

- ✅ Direct Outlook calendar events (native integration)
- ✅ Automatic calendar invitations
- ✅ No ICS files needed
- ✅ Professional Outlook experience
- ✅ ICS fallback if direct API fails

---

## 🔒 **Security Notes**

1. **Delegated vs Application Permissions**:

   - ✅ Delegated: Acts on behalf of signed-in user
   - ❌ Application: Acts as the app itself (requires admin consent for all users)

2. **Token Management**:

   - Access tokens expire in 1 hour
   - Refresh tokens last longer (used to get new access tokens)
   - Store securely in production (database/vault)

3. **Production Considerations**:
   - Use HTTPS redirect URLs
   - Store tokens in encrypted database
   - Implement proper error handling

---

## 🏁 **Quick Start Checklist**

- [ ] Azure app registration created
- [ ] Delegated permissions added and granted
- [ ] Client secret created and copied
- [ ] Environment variables configured
- [ ] Routes added to app
- [ ] Authorization flow completed
- [ ] Test meeting created successfully

---

## 🆘 **Troubleshooting**

### **Common Issues**

1. **"Permission denied" errors**:

   - Ensure you granted **admin consent** for permissions
   - Check permissions are **Delegated** not Application

2. **"Invalid redirect URI"**:

   - Verify redirect URI in Azure matches your app
   - Ensure HTTP vs HTTPS matches

3. **"Token expired"**:
   - Tokens expire - system will auto-refresh
   - Re-authorize if refresh token expires

### **Testing Commands**

```bash
# Check configuration
node test/test-outlook-setup.js

# Test ICS fallback (always works)
node test/test-production-outlook.js

# Test full delegated integration
# (after completing authorization)
curl http://localhost:3000/auth/outlook/test-meeting
```

---

**🎉 Once you complete the Azure setup and add the environment variables, your Outlook integration will provide native calendar invitations without ICS files!**
