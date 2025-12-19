# 🚀 Quick Start Guide

Get up and running in 5 minutes!

## Prerequisites Check

```bash
# Check Node.js version (need >= 18)
node --version

# Check npm version
npm --version
```

## Installation (2 minutes)

```bash
# 1. Navigate to project directory
cd "/Users/igdclt0242/Documents/Suraj/apply agent"

# 2. Install dependencies
npm install

# 3. Install Playwright browsers
npx playwright install chromium
```

## Configuration (2 minutes)

Edit the `.env` file that already exists in the project:

```bash
# Open in your editor
nano .env
# or
code .env
# or
vim .env
```

**Update this line with your email:**
```env
INSTAHYRE_EMAIL=your-actual-email@gmail.com
```

That's it! Keep everything else as default for now.

## First Run (1 minute)

```bash
npm start
```

### What to Expect

1. **Browser Opens** - A Chrome window will open
2. **Google Login** - You'll see the Google OAuth screen
   - ⚠️ **Manual Action Required**: Enter your password (only needed once)
   - Complete 2FA if you have it enabled
3. **Automation Starts** - Once logged in, sit back and watch!
4. **Excel File Created** - Check `data/applications.xlsx` for results

## Understanding the Output

### Terminal Output

```
╔════════════════════════════════════════════════════════════════╗
║         🚀 Job Application Automation System 🚀                ║
╚════════════════════════════════════════════════════════════════╝

2024-12-15 10:00:00 [info]: Initializing browser
2024-12-15 10:00:05 [info]: Login successful
2024-12-15 10:00:10 [info]: Found 25 job listings
2024-12-15 10:00:15 [info]: Processing job: Software Engineer at TechCorp
2024-12-15 10:00:20 [info]: Successfully applied to job
```

### Excel Output

Open `data/applications.xlsx` to see:
- Company names
- Job titles
- **Hiring manager names** ⭐
- Application dates
- Job URLs (clickable!)

## Next Steps

### Customize Settings

Want to apply to more/fewer jobs? Edit `.env`:

```env
# Apply to 100 jobs per session
MAX_APPLICATIONS_PER_SESSION=100

# Wait 5 seconds between applications
DELAY_BETWEEN_APPLICATIONS=5000
```

### Run in Background

Once you've tested and it works:

```env
# Edit .env
HEADLESS=true
```

Now run:
```bash
npm start
```

The browser will run invisibly in the background!

### Schedule Daily Runs

**macOS/Linux** - Add to crontab:
```bash
# Run daily at 9 AM
0 9 * * * cd /Users/igdclt0242/Documents/Suraj/apply\ agent && npm start
```

**Windows** - Use Task Scheduler

## Common First-Run Issues

### Issue: "INSTAHYRE_EMAIL is required"
**Solution**: You forgot to edit `.env` with your email

### Issue: Browser doesn't open
**Solution**: 
```bash
# Install browsers again
npx playwright install chromium
```

### Issue: Login fails
**Solution**: 
- Use the Google account email exactly as it appears
- Complete password manually on first run
- Wait for the page to fully load before the script continues

### Issue: No jobs found
**Solution**: 
- Your Instahyre profile might not have matching opportunities
- Check your profile completeness on Instahyre
- Try again later when new jobs are posted

## Troubleshooting

### Check Logs
```bash
# View recent activity
tail -20 logs/combined.log

# Watch logs in real-time
tail -f logs/combined.log
```

### Check Screenshots
```bash
# View screenshots folder
ls -la screenshots/
```

Screenshots are automatically taken when errors occur.

### Debug Mode

Want more detailed output?

```env
# Edit .env
LOG_LEVEL=debug
```

## Tips for Best Results

1. **Complete Your Instahyre Profile** - Better matches = more opportunities
2. **Run Regularly** - New jobs are posted daily
3. **Start Small** - Use `MAX_APPLICATIONS_PER_SESSION=10` to test
4. **Check Excel** - Review applications and track responses
5. **Be Patient** - The system adds delays to avoid being flagged

## Getting More Help

- **Full Documentation**: See `README.md`
- **Adding Platforms**: See `CONTRIBUTING.md`
- **Issues**: Check logs and screenshots first

## Success Checklist

- [x] Node.js 18+ installed
- [x] Dependencies installed (`npm install`)
- [x] Playwright browsers installed
- [x] `.env` configured with your email
- [x] First run completed successfully
- [x] Applications showing in Excel file

## What's Next?

1. **Check Excel**: Open `data/applications.xlsx`
2. **Review Applications**: See what jobs you applied to
3. **Track Responses**: Update the Status column as you hear back
4. **Add More Platforms**: See `CONTRIBUTING.md` to add Naukri, Wellfound, etc.

---

**🎉 Congratulations!** You're now automating your job applications!

Need help? Check the full README.md or open an issue.



