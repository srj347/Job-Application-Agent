# Contributing to Job Application Automation

Thank you for your interest in contributing! This guide will help you add new platforms to the system.

## 🏗️ Architecture Overview

The system follows a modular architecture with clear separation of concerns:

- **Base Platform**: Abstract class defining the interface
- **Platform Implementations**: Concrete implementations for each job platform
- **Services**: Shared functionality (Browser, Excel, etc.)
- **Factory**: Creates platform instances dynamically

## 🚀 Adding a New Platform

### Quick Start Checklist

- [ ] Create platform directory and class
- [ ] Implement required methods
- [ ] Add configuration
- [ ] Register in factory
- [ ] Test thoroughly
- [ ] Update documentation

### Detailed Steps

#### 1. Create Platform Directory Structure

```bash
mkdir -p src/platforms/yourplatform
touch src/platforms/yourplatform/YourPlatformPlatform.js
```

#### 2. Implement Platform Class

Your platform class must extend `BasePlatform` and implement these methods:

```javascript
import BasePlatform from '../base/BasePlatform.js';
import logger from '../../utils/logger.js';
import { sleep } from '../../utils/helpers.js';

class YourPlatformPlatform extends BasePlatform {
  constructor(config) {
    super('yourplatform', config);
    this.platformConfig = config.platforms.yourplatform;
  }

  /**
   * REQUIRED: Implement login logic
   * Should handle authentication and save auth state
   */
  async login() {
    const page = this.getPage();
    
    // Navigate to login page
    await page.goto(this.platformConfig.url);
    
    // Fill credentials
    await page.fill('input[name="email"]', this.platformConfig.email);
    await page.fill('input[name="password"]', this.platformConfig.password);
    
    // Submit login
    await page.click('button[type="submit"]');
    
    // Wait for redirect
    await page.waitForURL('**/dashboard**');
    
    // Save auth state
    await this.browserService.saveAuthState(this.platformName);
    
    logger.info('Login successful');
  }

  /**
   * REQUIRED: Navigate to jobs/opportunities page
   */
  async navigateToOpportunities() {
    const page = this.getPage();
    await page.goto(this.platformConfig.jobsUrl);
    await sleep(2000);
    logger.info('Navigated to opportunities');
  }

  /**
   * REQUIRED: Get list of job postings
   * @returns {Promise<Array>} Array of job element handles
   */
  async getJobListings() {
    const page = this.getPage();
    
    // Find job cards/listings
    const jobs = await page.$$('.job-card, .opportunity-item');
    
    logger.info(`Found ${jobs.length} jobs`);
    return jobs;
  }

  /**
   * REQUIRED: Extract job details from element
   * IMPORTANT: Must extract hiring person/recruiter name
   * @param {ElementHandle} jobElement 
   * @returns {Promise<Object>}
   */
  async extractJobDetails(jobElement) {
    const page = this.getPage();
    
    // Click to view details
    await jobElement.click();
    await sleep(1500);
    
    // Extract details
    const details = {
      companyName: await this.getTextContent('.company-name'),
      jobTitle: await this.getTextContent('h1.job-title'),
      hiringPerson: await this.extractHiringPerson(page),
      jobUrl: page.url(),
      location: await this.getTextContent('.location'),
      salary: await this.getTextContent('.salary'),
      notes: '',
    };
    
    return details;
  }

  /**
   * REQUIRED: Check if already applied
   * @param {Object} job 
   * @returns {Promise<boolean>}
   */
  async hasAlreadyApplied(job) {
    const page = this.getPage();
    
    // Look for applied indicator
    const appliedBadge = await page.$('.applied-badge');
    return appliedBadge !== null;
  }

  /**
   * REQUIRED: Apply to the job
   * @param {Object} job 
   * @returns {Promise<boolean>} Success status
   */
  async applyToJob(job) {
    const page = this.getPage();
    
    try {
      // Find and click apply button
      await page.click('button.apply-btn');
      await sleep(1000);
      
      // Handle any confirmation
      await page.click('button.confirm');
      
      logger.info('Applied successfully');
      return true;
    } catch (error) {
      logger.error('Failed to apply', { error: error.message });
      return false;
    }
  }

  /**
   * HELPER: Extract hiring person name
   * This is crucial for the Excel sheet
   */
  async extractHiringPerson(page) {
    try {
      // Method 1: Direct selector
      const recruiterEl = await page.$('.recruiter-name');
      if (recruiterEl) {
        return await recruiterEl.textContent();
      }
      
      // Method 2: Look in posted-by section
      const postedBy = await page.$('.posted-by');
      if (postedBy) {
        const text = await postedBy.textContent();
        return text.replace(/Posted by:?/i, '').trim();
      }
      
      // Method 3: Pattern matching
      const pageText = await page.textContent('body');
      const nameMatch = pageText.match(/Recruiter:?\s*([A-Z][a-z]+ [A-Z][a-z]+)/);
      if (nameMatch) {
        return nameMatch[1];
      }
      
      return 'N/A';
    } catch (error) {
      logger.debug('Could not extract hiring person', { error: error.message });
      return 'N/A';
    }
  }
}

export default YourPlatformPlatform;
```

#### 3. Add Configuration

Edit `src/utils/config.js`:

```javascript
platforms: {
  yourplatform: {
    email: process.env.YOURPLATFORM_EMAIL,
    password: process.env.YOURPLATFORM_PASSWORD,
    url: 'https://www.yourplatform.com/',
    jobsUrl: 'https://www.yourplatform.com/jobs',
  },
}
```

Add validation in `validateConfig()`:

```javascript
if (platform === 'yourplatform') {
  if (!platformConfig.email) {
    throw new Error('YOURPLATFORM_EMAIL is required');
  }
  if (!platformConfig.password) {
    throw new Error('YOURPLATFORM_PASSWORD is required');
  }
}
```

#### 4. Register in Factory

Edit `src/platforms/PlatformFactory.js`:

```javascript
import YourPlatformPlatform from './yourplatform/YourPlatformPlatform.js';

static platforms = {
  instahyre: InstahyrePlatform,
  yourplatform: YourPlatformPlatform,
};
```

#### 5. Add Environment Variables

Add to `.env.example`:

```env
# Your Platform
YOURPLATFORM_EMAIL=your-email@example.com
YOURPLATFORM_PASSWORD=your-password
```

#### 6. Add npm Script

Edit `package.json`:

```json
"scripts": {
  "start:yourplatform": "node src/index.js --platform=yourplatform"
}
```

#### 7. Update Documentation

Add your platform to `README.md`:

- Add row to "Supported Platforms" table
- Mention any special authentication requirements
- Add any platform-specific troubleshooting

## 🧪 Testing Your Platform

### Manual Testing

```bash
# Set environment
export YOURPLATFORM_EMAIL=test@example.com
export YOURPLATFORM_PASSWORD=testpass

# Run with visible browser
export HEADLESS=false

# Run platform
npm run start:yourplatform
```

### Testing Checklist

- [ ] Login works correctly
- [ ] Navigates to jobs page
- [ ] Finds job listings
- [ ] Extracts all job details correctly
- [ ] **Extracts hiring person name** ✨
- [ ] Detects already-applied jobs
- [ ] Applies to jobs successfully
- [ ] Saves to Excel with all fields
- [ ] Handles errors gracefully
- [ ] Takes screenshots on errors

### Common Issues

**Selectors not found**: Use Playwright inspector
```bash
npx playwright codegen https://www.yourplatform.com/
```

**Authentication fails**: 
- Check credentials
- Handle 2FA if required
- Save auth state properly

**Jobs not found**:
- Wait for dynamic content
- Use multiple selector strategies
- Check network requests for API endpoints

## 📝 Code Standards

### Naming Conventions

- Class names: `PascalCase` (e.g., `YourPlatformPlatform`)
- Method names: `camelCase` (e.g., `getJobListings`)
- Constants: `UPPER_SNAKE_CASE` (e.g., `MAX_RETRIES`)
- Files: Match class name (e.g., `YourPlatformPlatform.js`)

### Logging

Always log important actions:

```javascript
logger.info('Action description', { context: 'data' });
logger.error('Error description', { error: error.message });
logger.debug('Debug info', { details: 'verbose' });
```

### Error Handling

```javascript
try {
  // Your code
} catch (error) {
  logger.error('Operation failed', { error: error.message });
  await this.takeScreenshot('error_context');
  throw error; // Or return false depending on context
}
```

### Async/Await

Always use async/await, never callbacks:

```javascript
// Good
await page.click('.button');

// Bad
page.click('.button').then(() => { ... });
```

## 🎯 Key Implementation Points

### 1. Hiring Person Extraction (Critical!)

This is a key requirement. Try multiple strategies:

```javascript
async extractHiringPerson(page) {
  // Strategy 1: Direct selector
  let name = await this.extractBySelector('.recruiter-name');
  if (name) return name;
  
  // Strategy 2: Text pattern
  name = await this.extractByPattern(/Recruiter:\s*(.+)/);
  if (name) return name;
  
  // Strategy 3: API data
  name = await this.extractFromAPI();
  if (name) return name;
  
  return 'N/A';
}
```

### 2. Duplicate Detection

Implement both checks:

```javascript
async hasAlreadyApplied(job) {
  // Check in Excel (handled by base class)
  const inExcel = await this.excelService.applicationExists(job.jobUrl);
  
  // Check on platform
  const onPlatform = await this.checkPlatformAppliedStatus();
  
  return inExcel || onPlatform;
}
```

### 3. Robust Selectors

Use multiple fallback selectors:

```javascript
const titleSelectors = [
  'h1[data-testid="job-title"]',  // Most specific
  '.job-title',                    // Class-based
  'h1',                           // Element fallback
];

for (const selector of titleSelectors) {
  const element = await page.$(selector);
  if (element) {
    return await element.textContent();
  }
}
```

### 4. Rate Limiting

Respect platform limits:

```javascript
// Use delays
await sleep(this.delayBetweenApplications);

// Limit applications
if (this.applicationCount >= this.maxApplications) {
  break;
}
```

## 🐛 Debugging Tips

### Enable Debug Logging

```env
LOG_LEVEL=debug
```

### Use Screenshots

```javascript
await this.takeScreenshot('debug_point');
```

### Playwright Inspector

```bash
PWDEBUG=1 npm run start:yourplatform
```

### Check Logs

```bash
tail -f logs/combined.log
```

## 📚 Resources

- [Playwright Documentation](https://playwright.dev/)
- [ExcelJS Documentation](https://github.com/exceljs/exceljs)
- [Winston Logger](https://github.com/winstonjs/winston)

## ✅ Pull Request Checklist

Before submitting:

- [ ] Code follows existing patterns
- [ ] All required methods implemented
- [ ] Hiring person extraction works
- [ ] Configuration added
- [ ] Factory registration done
- [ ] Documentation updated
- [ ] Tested with real platform
- [ ] No hardcoded credentials
- [ ] Error handling in place
- [ ] Screenshots on errors

## 🤝 Getting Help

- Check existing platform implementations
- Review `BasePlatform.js` for available helpers
- Open an issue for questions
- Join discussions for collaboration

---

**Thank you for contributing!** Your work helps job seekers automate their applications. 🚀



