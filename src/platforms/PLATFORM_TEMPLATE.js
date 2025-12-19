/**
 * TEMPLATE FOR NEW PLATFORM IMPLEMENTATION
 * 
 * Copy this file to create a new platform:
 * 1. Copy to: src/platforms/yourplatform/YourPlatformPlatform.js
 * 2. Replace all instances of "YourPlatform" with actual platform name
 * 3. Replace all instances of "yourplatform" with lowercase platform name
 * 4. Implement all methods marked as "TODO"
 * 5. Test thoroughly
 * 6. Register in PlatformFactory.js
 * 
 * See CONTRIBUTING.md for detailed instructions
 */

import BasePlatform from '../base/BasePlatform.js';
import logger from '../../utils/logger.js';
import { sleep } from '../../utils/helpers.js';

class YourPlatformPlatform extends BasePlatform {
  constructor(config) {
    super('yourplatform', config);
    this.platformConfig = config.platforms.yourplatform;
    
    // Platform-specific configuration
    this.baseUrl = this.platformConfig.url;
    this.jobsUrl = this.platformConfig.jobsUrl || this.baseUrl + '/jobs';
  }

  /**
   * TODO: Implement login logic
   * 
   * This method should:
   * 1. Navigate to login page
   * 2. Fill in credentials
   * 3. Submit login form
   * 4. Wait for successful login
   * 5. Save authentication state
   * 
   * @throws {Error} If login fails
   */
  async login() {
    try {
      const page = this.getPage();
      
      logger.info('Starting login process');
      
      // TODO: Navigate to login page
      await page.goto(this.baseUrl + '/login');
      await sleep(2000);
      
      // TODO: Fill login credentials
      await page.fill('input[name="email"]', this.platformConfig.email);
      await page.fill('input[name="password"]', this.platformConfig.password);
      
      // TODO: Submit form
      await page.click('button[type="submit"]');
      
      // TODO: Wait for successful login (adjust selector)
      await page.waitForURL('**/dashboard**', { timeout: 30000 });
      
      // Save authentication state
      await this.browserService.saveAuthState(this.platformName);
      
      logger.info('Login successful');
    } catch (error) {
      logger.error('Login failed', { error: error.message });
      await this.takeScreenshot('login_error');
      throw error;
    }
  }

  /**
   * TODO: Navigate to opportunities/jobs page
   * 
   * This method should:
   * 1. Navigate to the jobs listing page
   * 2. Wait for page to load
   * 3. Handle any popups/modals if needed
   */
  async navigateToOpportunities() {
    try {
      const page = this.getPage();
      
      logger.info('Navigating to opportunities page');
      
      // TODO: Navigate to jobs page
      await page.goto(this.jobsUrl);
      await sleep(3000); // Wait for dynamic content
      
      // TODO: Close any popups/modals if needed
      const closeButton = await page.$('.modal-close, .popup-close');
      if (closeButton) {
        await closeButton.click();
        await sleep(1000);
      }
      
      logger.info('Arrived at opportunities page');
      await this.takeScreenshot('opportunities_page');
    } catch (error) {
      logger.error('Failed to navigate to opportunities', { error: error.message });
      throw error;
    }
  }

  /**
   * TODO: Get list of job postings
   * 
   * This method should:
   * 1. Find all job cards/items on the page
   * 2. Return array of ElementHandles
   * 3. Handle pagination if needed
   * 
   * @returns {Promise<Array>} Array of job ElementHandles
   */
  async getJobListings() {
    try {
      const page = this.getPage();
      
      // TODO: Adjust selectors to match platform's HTML
      const jobSelectors = [
        '.job-card',
        '.opportunity-item',
        '[data-testid="job-posting"]',
        // Add more selectors as fallbacks
      ];
      
      let jobs = [];
      
      // Try each selector until jobs are found
      for (const selector of jobSelectors) {
        jobs = await page.$$(selector);
        if (jobs.length > 0) {
          logger.info(`Found ${jobs.length} jobs using selector: ${selector}`);
          break;
        }
      }
      
      if (jobs.length === 0) {
        logger.warn('No job listings found');
        await this.takeScreenshot('no_jobs_found');
      }
      
      return jobs;
    } catch (error) {
      logger.error('Failed to get job listings', { error: error.message });
      throw error;
    }
  }

  /**
   * TODO: Extract detailed job information
   * 
   * CRITICAL: Must extract hiring person/recruiter name!
   * 
   * This method should:
   * 1. Click on job to view details (if needed)
   * 2. Extract all relevant information
   * 3. MUST extract hiring person name
   * 4. Return job details object
   * 
   * @param {ElementHandle} jobElement - The job element
   * @returns {Promise<Object>} Job details including hiring person
   */
  async extractJobDetails(jobElement) {
    try {
      const page = this.getPage();
      
      // TODO: Click on job to view details
      await jobElement.click();
      await sleep(2000);
      
      // Wait for details to load
      await page.waitForLoadState('domcontentloaded');
      
      // TODO: Extract job information (adjust selectors)
      const jobDetails = {
        companyName: await this.extractText('.company-name', 'Unknown'),
        jobTitle: await this.extractText('h1.job-title', 'Unknown'),
        hiringPerson: await this.extractHiringPerson(page), // CRITICAL!
        jobUrl: page.url(),
        location: await this.extractText('.location', 'Unknown'),
        salary: await this.extractText('.salary', 'N/A'),
        notes: '',
      };
      
      // Add additional info to notes
      jobDetails.notes = `Location: ${jobDetails.location}, Salary: ${jobDetails.salary}`;
      
      logger.info('Extracted job details', {
        company: jobDetails.companyName,
        title: jobDetails.jobTitle,
        hiringPerson: jobDetails.hiringPerson,
      });
      
      return jobDetails;
    } catch (error) {
      logger.error('Failed to extract job details', { error: error.message });
      await this.takeScreenshot('extract_error');
      throw error;
    }
  }

  /**
   * TODO: Extract hiring person/recruiter name
   * 
   * CRITICAL METHOD: This extracts the hiring manager name for Excel
   * 
   * Try multiple strategies:
   * 1. Direct selector (best)
   * 2. Text pattern matching
   * 3. API data extraction
   * 4. Section-based extraction
   * 
   * @param {Page} page - Playwright page
   * @returns {Promise<string>} Hiring person name or 'N/A'
   */
  async extractHiringPerson(page) {
    try {
      // TODO: Strategy 1 - Direct selector
      const recruiterSelectors = [
        '.recruiter-name',
        '.hiring-manager',
        '[data-testid="recruiter"]',
        '.posted-by',
      ];
      
      for (const selector of recruiterSelectors) {
        const element = await page.$(selector);
        if (element) {
          let text = await element.textContent();
          text = text.replace(/Posted by|Recruiter:|Contact:/gi, '').trim();
          if (text && text.length > 0 && text.length < 100) {
            return text;
          }
        }
      }
      
      // TODO: Strategy 2 - Text pattern matching
      const bodyText = await page.textContent('body');
      const patterns = [
        /Recruiter:?\s*([A-Z][a-z]+ [A-Z][a-z]+)/,
        /Posted by:?\s*([A-Z][a-z]+ [A-Z][a-z]+)/,
        /Contact:?\s*([A-Z][a-z]+ [A-Z][a-z]+)/,
      ];
      
      for (const pattern of patterns) {
        const match = bodyText.match(pattern);
        if (match && match[1]) {
          return match[1];
        }
      }
      
      // TODO: Strategy 3 - Check specific sections
      const contactSection = await page.$('.contact-info, .recruiter-info');
      if (contactSection) {
        const text = await contactSection.textContent();
        const nameMatch = text.match(/([A-Z][a-z]+ [A-Z][a-z]+)/);
        if (nameMatch) {
          return nameMatch[1];
        }
      }
      
      logger.debug('Could not extract hiring person');
      return 'N/A';
    } catch (error) {
      logger.debug('Error extracting hiring person', { error: error.message });
      return 'N/A';
    }
  }

  /**
   * TODO: Check if already applied to this job
   * 
   * This method should:
   * 1. Look for "Applied" badge/indicator
   * 2. Check button state (disabled/already applied)
   * 3. Return true if already applied
   * 
   * @param {Object} job - Job details object
   * @returns {Promise<boolean>} True if already applied
   */
  async hasAlreadyApplied(job) {
    try {
      const page = this.getPage();
      
      // TODO: Adjust selectors for platform's applied indicators
      const appliedIndicators = [
        'text=/Applied/i',
        '.applied-badge',
        'button[disabled]:has-text("Apply")',
        '.application-sent',
      ];
      
      for (const selector of appliedIndicators) {
        const element = await page.$(selector);
        if (element) {
          logger.info('Already applied to this job');
          return true;
        }
      }
      
      return false;
    } catch (error) {
      logger.error('Error checking applied status', { error: error.message });
      return false;
    }
  }

  /**
   * TODO: Apply to the job
   * 
   * This method should:
   * 1. Find the apply button
   * 2. Click apply
   * 3. Handle any confirmation dialogs
   * 4. Return success status
   * 
   * @param {Object} job - Job details object
   * @returns {Promise<boolean>} True if application successful
   */
  async applyToJob(job) {
    try {
      const page = this.getPage();
      
      logger.info('Attempting to apply', {
        company: job.companyName,
        title: job.jobTitle,
      });
      
      // TODO: Find apply button (adjust selectors)
      const applySelectors = [
        'button:has-text("Apply")',
        'button:has-text("Apply Now")',
        '.apply-button',
        '[data-testid="apply-button"]',
      ];
      
      let applyButton = null;
      for (const selector of applySelectors) {
        applyButton = await page.$(selector);
        if (applyButton) {
          break;
        }
      }
      
      if (!applyButton) {
        logger.warn('Apply button not found');
        await this.takeScreenshot('no_apply_button');
        return false;
      }
      
      // Check if button is disabled
      const isDisabled = await applyButton.evaluate(el => el.disabled);
      if (isDisabled) {
        logger.warn('Apply button is disabled');
        return false;
      }
      
      // Click apply
      await applyButton.click();
      await sleep(2000);
      
      // TODO: Handle confirmation dialogs
      await this.handleApplicationConfirmation();
      
      logger.info('Application submitted successfully');
      await this.takeScreenshot('application_success');
      
      return true;
    } catch (error) {
      logger.error('Failed to apply', {
        error: error.message,
        company: job.companyName,
      });
      await this.takeScreenshot('application_error');
      return false;
    }
  }

  /**
   * TODO: Handle any confirmation dialogs
   * 
   * This is called after clicking apply button
   * Handle any additional steps like:
   * - Confirmation popups
   * - Cover letter prompts
   * - Success messages
   */
  async handleApplicationConfirmation() {
    try {
      const page = this.getPage();
      await sleep(1000);
      
      // TODO: Look for and click confirmation buttons
      const confirmSelectors = [
        'button:has-text("Confirm")',
        'button:has-text("Submit")',
        'button:has-text("Yes")',
      ];
      
      for (const selector of confirmSelectors) {
        const button = await page.$(selector);
        if (button) {
          await button.click();
          logger.info('Clicked confirmation button');
          await sleep(1500);
          break;
        }
      }
      
      // TODO: Close any success modals
      const closeSelectors = [
        'button:has-text("Close")',
        'button:has-text("OK")',
        '.modal-close',
      ];
      
      for (const selector of closeSelectors) {
        const button = await page.$(selector);
        if (button) {
          await button.click();
          await sleep(1000);
          break;
        }
      }
    } catch (error) {
      logger.debug('No confirmation dialog or error handling it', {
        error: error.message,
      });
    }
  }

  // ============ HELPER METHODS ============

  /**
   * Helper: Extract text from selector with fallback
   */
  async extractText(selector, fallback = '') {
    try {
      const page = this.getPage();
      const element = await page.$(selector);
      if (element) {
        return (await element.textContent()).trim();
      }
      return fallback;
    } catch (error) {
      return fallback;
    }
  }

  /**
   * Helper: Navigate to next page (if pagination exists)
   * Override in subclass if platform has pagination
   */
  async goToNextPage() {
    try {
      const page = this.getPage();
      
      const nextButton = await page.$('button:has-text("Next"), .pagination .next');
      if (nextButton) {
        const isDisabled = await nextButton.evaluate(el => 
          el.disabled || el.classList.contains('disabled')
        );
        
        if (!isDisabled) {
          await nextButton.click();
          await sleep(2000);
          return true;
        }
      }
      
      return false;
    } catch (error) {
      return false;
    }
  }
}

export default YourPlatformPlatform;

/**
 * CHECKLIST BEFORE COMMITTING:
 * 
 * [ ] All TODO comments addressed
 * [ ] Selectors tested and working
 * [ ] Hiring person extraction implemented and working
 * [ ] Error handling in place
 * [ ] Screenshots on errors
 * [ ] Logging statements added
 * [ ] Tested with real platform
 * [ ] Configuration added to config.js
 * [ ] Registered in PlatformFactory.js
 * [ ] Documentation updated in README.md
 * [ ] No hardcoded credentials
 */



