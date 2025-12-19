# 🔧 Troubleshooting Guide

## Common Issues and Solutions

### Issue 1: Login Fails / Already Logged In But Can't See Jobs

**Symptoms:**
- Logs show "Already logged in" but no jobs found
- Page doesn't seem to be on opportunities page
- Authentication seems stuck

**Cause:** Expired or corrupted authentication state

**Solution:**

```bash
# Clear authentication cache
npm run clear-auth

# Or manually:
rm -rf .auth/

# Then run again
npm start
```

When the browser opens:
1. **Wait for the login page to load**
2. **Click "Sign in with Google"**
3. **Select your account**
4. **Enter password** (if prompted)
5. **Complete 2FA** (if you have it)
6. **Wait** for redirect to opportunities page

The system will wait up to 2 minutes for you to complete login manually.

---

### Issue 2: No Jobs Found

**Symptoms:**
- "No job listings found on the page"
- "Found 0 job listings"

**Possible Causes & Solutions:**

#### Cause A: Not Actually Logged In
```bash
# Clear auth and re-login
npm run clear-auth
npm start
```

#### Cause B: No Matching Opportunities
- Your Instahyre profile may not have matching jobs
- Check your profile completeness
- Update your skills and preferences
- Try again when more jobs are posted

#### Cause C: Page Selectors Changed
- Instahyre may have updated their website
- Check the screenshot: `screenshots/no_jobs_found_*.png`
- Update selectors in `InstahyrePlatform.js`

**To check manually:**
1. Visit https://www.instahyre.com/candidate/opportunities/?matching=true
2. Log in with your account
3. See if there are any job listings visible
4. If yes but script can't find them, selectors need updating

---

### Issue 3: Google OAuth Fails

**Symptoms:**
- Stuck at Google login page
- "Login timeout" error
- Can't complete OAuth flow

**Solutions:**

**Solution 1: Manual Login**
- The system automatically waits 2 minutes for manual login
- Complete the login steps manually in the browser
- System will detect successful login and continue

**Solution 2: Check Browser Settings**
```bash
# Make sure browser is visible
# Edit .env file:
HEADLESS=false
```

**Solution 3: Clear Cookies**
```bash
npm run clear-auth
npm start
```

---

### Issue 4: Browser Doesn't Open

**Symptoms:**
- Script runs but no browser window appears
- "Browser initialization failed"

**Solutions:**

**Check HEADLESS setting:**
```bash
# Edit .env
HEADLESS=false  # Must be false to see browser
```

**Reinstall browser:**
```bash
npx playwright install --force chromium
```

**Try different browser:**
```bash
# Edit .env
BROWSER_TYPE=firefox  # or webkit
```

---

### Issue 5: Rate Limited / Too Many Requests

**Symptoms:**
- Getting blocked or rate limited
- Applications not going through

**Solutions:**

```bash
# Edit .env - Increase delays
DELAY_BETWEEN_APPLICATIONS=5000  # 5 seconds
MAX_APPLICATIONS_PER_SESSION=20  # Reduce limit
```

**Best practices:**
- Don't run too frequently (max 2-3 times per day)
- Use realistic delays (3-5 seconds minimum)
- Limit applications per session (20-30 max)

---

### Issue 6: Excel File Errors

**Symptoms:**
- Can't write to Excel
- File is locked
- Corrupt file

**Solutions:**

**Close Excel:**
- Make sure `applications.xlsx` is not open in Excel

**Check permissions:**
```bash
ls -la data/applications.xlsx
chmod 644 data/applications.xlsx
```

**Delete and recreate:**
```bash
rm data/applications.xlsx
npm start
```

---

### Issue 7: Authentication State Keeps Expiring

**Symptoms:**
- Need to login every time
- Auth state not being saved

**Solutions:**

**Check .auth directory:**
```bash
ls -la .auth/
# Should see instahyre.json after login
```

**Check permissions:**
```bash
mkdir -p .auth
chmod 755 .auth
```

**Force save after manual login:**
- Complete login manually
- Wait for opportunities page to load
- Auth should save automatically

---

## Debugging Tools

### View Screenshots

```bash
# View latest screenshots
ls -lt screenshots/ | head -10

# Open a specific screenshot
open screenshots/instahyre_opportunities_page_*.png
# or on Linux: xdg-open screenshots/...
```

### View Logs

```bash
# View recent logs
tail -50 logs/combined.log

# Watch logs in real-time
tail -f logs/combined.log

# View errors only
tail -50 logs/error.log
```

### Enable Debug Mode

```bash
# Edit .env
LOG_LEVEL=debug

# Run
npm start
```

### Playwright Inspector

```bash
# Run with inspector (step through automation)
PWDEBUG=1 npm start
```

---

## Quick Fixes Cheat Sheet

```bash
# Clear authentication
npm run clear-auth

# Clear everything and start fresh
rm -rf .auth/ data/*.xlsx logs/*.log screenshots/*
npm start

# Force visible browser
echo 'HEADLESS=false' >> .env

# Enable debug logging
echo 'LOG_LEVEL=debug' >> .env

# Reduce speed (more reliable)
echo 'DELAY_BETWEEN_APPLICATIONS=5000' >> .env
```

---

## When to Update Selectors

If Instahyre changes their website, you may need to update CSS selectors.

**File to edit:** `src/platforms/instahyre/InstahyrePlatform.js`

**Common selectors to update:**

1. **Job Cards:** Lines ~650-655
```javascript
const jobListSelectors = [
  '[class*="opportunity-card"]',  // Update these
  '[class*="job-card"]',
  // Add new selectors
];
```

2. **Company Name:** Lines ~327-332
3. **Job Title:** Lines ~340-350
4. **Hiring Person:** Lines ~360-390
5. **Apply Button:** Lines ~520-528

**How to find new selectors:**
```bash
# Use Playwright codegen
npx playwright codegen https://www.instahyre.com/
```

---

## Getting Help

1. **Check Screenshots:** `screenshots/` directory shows what the browser saw
2. **Check Logs:** `logs/combined.log` has detailed information
3. **Enable Debug Mode:** Set `LOG_LEVEL=debug` in `.env`
4. **Run with Visible Browser:** Set `HEADLESS=false` in `.env`
5. **Check This Guide:** Most issues are covered here

---

## Common Error Messages

### "INSTAHYRE_EMAIL is required"
```bash
# Edit .env and set your email
INSTAHYRE_EMAIL=your-email@gmail.com
```

### "getJobListings() method must be implemented"
- This was a bug in the initial version
- Should be fixed now
- If you still see it, the file wasn't updated properly

### "Login failed - timeout"
- Complete login manually in the browser
- System waits 2 minutes for manual login
- Make sure you're using the correct Google account

### "No job listings found"
- Clear auth: `npm run clear-auth`
- Re-login: `npm start`
- Check if jobs are visible when you login manually

---

## Prevention Tips

1. **First Run:** Always run with `HEADLESS=false` first time
2. **Reasonable Limits:** Use `MAX_APPLICATIONS_PER_SESSION=20-30`
3. **Adequate Delays:** Use `DELAY_BETWEEN_APPLICATIONS=3000` minimum
4. **Profile Complete:** Keep Instahyre profile updated for better matches
5. **Regular Runs:** Run daily rather than multiple times per day

---

## Still Having Issues?

1. Delete everything and start fresh:
```bash
npm run clear-auth
rm -rf data/*.xlsx logs/*.log screenshots/*
npm start
```

2. Check the main README.md for setup instructions

3. Review SETUP_GUIDE.md for detailed installation steps

4. Check screenshots to see what the browser is actually doing

5. Enable debug logging to see detailed execution



