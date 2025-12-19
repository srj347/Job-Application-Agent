# 🛠️ Complete Setup Guide

## Step-by-Step Installation

### Step 1: Verify Prerequisites ✅

Open your terminal and run:

```bash
# Check Node.js version (need 18+)
node --version
# Should show: v18.x.x or higher

# Check npm
npm --version
# Should show: 8.x.x or higher
```

If Node.js is not installed or version is too old:
- **macOS**: `brew install node` or download from [nodejs.org](https://nodejs.org)
- **Linux**: Use your package manager or [nodejs.org](https://nodejs.org)
- **Windows**: Download from [nodejs.org](https://nodejs.org)

### Step 2: Navigate to Project Directory 📁

```bash
cd "/Users/igdclt0242/Documents/Suraj/apply agent"
```

### Step 3: Install Dependencies 📦

```bash
# Install all npm packages
npm install
```

This will install:
- Playwright (browser automation)
- ExcelJS (Excel file handling)
- Winston (logging)
- dotenv (environment configuration)

**Expected output:**
```
added 200+ packages in 30s
```

### Step 4: Install Browser 🌐

```bash
# Install Chromium browser for Playwright
npx playwright install chromium
```

**Note**: This downloads a browser (~150MB). It's separate from your regular Chrome.

**Expected output:**
```
Downloading Chromium...
✓ chromium downloaded
```

### Step 5: Configure Environment ⚙️

The `.env` file already exists. You just need to edit it:

```bash
# Open in your favorite editor
nano .env
# or
code .env
# or
vim .env
```

**REQUIRED**: Change this line:
```env
INSTAHYRE_EMAIL=your-actual-email@gmail.com
```

Replace `your-actual-email@gmail.com` with your actual Gmail address that you use for Instahyre.

**Example**:
```env
INSTAHYRE_EMAIL=john.doe@gmail.com
```

### Step 6: Optional Configuration (Advanced) 🔧

You can customize these settings in `.env`:

```env
# Run browser invisibly (after testing)
HEADLESS=false    # Change to true for background mode

# Number of applications per session
MAX_APPLICATIONS_PER_SESSION=50    # Adjust as needed

# Delay between applications (milliseconds)
DELAY_BETWEEN_APPLICATIONS=2000    # Increase if being rate-limited

# Enable debug logging
LOG_LEVEL=info    # Change to debug for detailed logs
```

### Step 7: First Test Run 🚀

```bash
npm start
```

**What will happen:**

1. **Browser Opens** ✅
   - A Chrome window will appear
   - Don't close it!

2. **Instahyre Login** 🔐
   - Browser navigates to Instahyre
   - Google OAuth screen appears
   - **ACTION REQUIRED**: Enter your password
   - Complete 2FA if you have it

3. **Automation Begins** 🤖
   - Browser navigates to opportunities
   - Finds job listings
   - Applies to jobs automatically
   - You'll see progress in terminal

4. **Excel File Created** 📊
   - Check `data/applications.xlsx`
   - Contains all application details
   - Includes hiring manager names!

### Step 8: Verify Results ✅

After the script completes:

1. **Check Terminal Output**:
```
╔════════════════════════════════════════════════════════════════╗
║                    Application Summary                         ║
╚════════════════════════════════════════════════════════════════╝

  Platform: instahyre
  Total Applications: 15
  ...
```

2. **Check Excel File**:
```bash
open data/applications.xlsx
# or on Linux: xdg-open data/applications.xlsx
# or on Windows: start data/applications.xlsx
```

3. **Check Logs** (if needed):
```bash
cat logs/combined.log
```

## Troubleshooting Common Setup Issues

### Issue: npm install fails

**Error**: `EACCES: permission denied`

**Solution**:
```bash
# Don't use sudo! Fix npm permissions instead
mkdir ~/.npm-global
npm config set prefix '~/.npm-global'
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.zshrc
source ~/.zshrc
```

### Issue: Playwright install fails

**Error**: Browser download fails

**Solution**:
```bash
# Try with specific version
npx playwright@latest install chromium

# Or use system Chrome (less reliable)
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
npm install
```

### Issue: Browser doesn't open

**Solution 1** - Check HEADLESS setting:
```env
# In .env file
HEADLESS=false    # Must be false to see browser
```

**Solution 2** - Reinstall browser:
```bash
npx playwright install --force chromium
```

### Issue: Login fails

**Symptoms**: Stuck at login page

**Solutions**:
- Verify `INSTAHYRE_EMAIL` matches your Google account exactly
- Check for typos in email
- Try manual login (the system will wait 60 seconds)
- Check if Google requires additional verification

### Issue: No jobs found

**Symptoms**: "Found 0 job listings"

**Solutions**:
- Check your Instahyre profile completeness
- Try at different times (new jobs posted throughout day)
- Verify you have matching opportunities on Instahyre website
- Check `screenshots/no_jobs_found.png` for visual debugging

### Issue: Excel file won't open

**Error**: File is locked or corrupt

**Solutions**:
- Close Excel if it's open
- Check file permissions: `ls -la data/applications.xlsx`
- Delete and recreate: `rm data/applications.xlsx` then run again

## Post-Setup Configuration

### Running in Background (After Successful Test)

Once you've verified everything works:

1. Edit `.env`:
```env
HEADLESS=true
```

2. Run:
```bash
npm start
```

Browser will run invisibly in the background!

### Schedule Automatic Runs

#### macOS/Linux - Using cron

```bash
# Edit crontab
crontab -e

# Add this line (runs daily at 9 AM)
0 9 * * * cd /Users/igdclt0242/Documents/Suraj/apply\ agent && npm start >> ~/job_automation.log 2>&1
```

#### Windows - Using Task Scheduler

1. Open Task Scheduler
2. Create Basic Task
3. Trigger: Daily at 9 AM
4. Action: Start a program
5. Program: `node`
6. Arguments: `src/index.js`
7. Start in: `C:\Users\...\apply agent`

### Setting Up Multiple Platforms (Future)

When Naukri, Wellfound, etc. are added:

1. Add credentials to `.env`:
```env
NAUKRI_EMAIL=your-email@example.com
NAUKRI_PASSWORD=your-password

WELLFOUND_EMAIL=your-email@example.com
WELLFOUND_PASSWORD=your-password
```

2. Run specific platform:
```bash
npm run start:naukri
npm run start:wellfound
```

## Directory Structure After Setup

```
apply-agent/
├── .auth/                      # Created after first login
│   └── instahyre.json         # Saved authentication
├── data/                       # Created on first run
│   └── applications.xlsx      # Your applications ⭐
├── logs/                       # Created on first run
│   ├── combined.log           # All logs
│   └── error.log              # Errors only
├── node_modules/               # Created by npm install
├── screenshots/                # Created as needed
│   └── [debug screenshots]
├── src/                        # Application source code
└── .env                        # Your configuration ⚙️
```

## Health Check Commands

```bash
# Check if dependencies are installed
npm list --depth=0

# Check if Playwright browser is installed
npx playwright --version

# Test browser launch
npx playwright open https://www.instahyre.com/

# View recent activity
tail -20 logs/combined.log

# Check Excel file
ls -lh data/applications.xlsx
```

## Updating the System

```bash
# Update dependencies
npm update

# Update Playwright
npm install playwright@latest
npx playwright install chromium

# Pull latest code (if using git)
git pull
npm install
```

## Performance Tips

### For Faster Runs

```env
# Reduce delay (but may trigger rate limits)
DELAY_BETWEEN_APPLICATIONS=1000

# Run headless (faster)
HEADLESS=true
```

### For More Reliability

```env
# Increase delay (more human-like)
DELAY_BETWEEN_APPLICATIONS=5000

# Run with visible browser (for debugging)
HEADLESS=false
```

### For Maximum Applications

```env
# Increase limit
MAX_APPLICATIONS_PER_SESSION=100

# But keep reasonable delay
DELAY_BETWEEN_APPLICATIONS=3000
```

## Security Checklist

- [ ] `.env` file not committed to git
- [ ] `.auth/` directory in `.gitignore`
- [ ] No passwords in code
- [ ] Excel file not shared publicly
- [ ] Logs don't contain sensitive data in public repos

## Getting Help

### Documentation

1. **Quick Start**: `QUICKSTART.md`
2. **Full Guide**: `README.md`
3. **Contributing**: `CONTRIBUTING.md`
4. **Architecture**: `ARCHITECTURE.md`

### Debugging

```bash
# Enable debug mode
export LOG_LEVEL=debug
npm start

# Run with Playwright inspector
export PWDEBUG=1
npm start

# Check logs
tail -f logs/combined.log
```

### Common Commands

```bash
# Run default platform
npm start

# Run specific platform
npm run start:instahyre

# View help
node src/index.js --help

# Check version
node --version
npm --version
```

## Success Indicators

You know setup is complete when:

- ✅ `npm install` completes without errors
- ✅ Playwright browser downloads successfully
- ✅ `.env` file has your email
- ✅ First run opens browser
- ✅ Login completes successfully
- ✅ Jobs are found and processed
- ✅ `data/applications.xlsx` is created
- ✅ Excel contains application records with hiring person names
- ✅ No errors in `logs/error.log`

## Next Steps After Setup

1. **Review Applications**: Open Excel and see what you applied to
2. **Adjust Settings**: Fine-tune limits and delays
3. **Schedule Runs**: Set up daily automation
4. **Track Results**: Update Excel with interview/rejection status
5. **Extend System**: Add more platforms (see CONTRIBUTING.md)

---

**Congratulations!** 🎉 Your job application automation system is ready to use!

**Pro Tip**: Run it daily with `HEADLESS=true` to automatically apply to new opportunities!



