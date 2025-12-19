import logger from '../../utils/logger.js';
import { sleep, generateId } from '../../utils/helpers.js';
import BrowserService from '../../services/BrowserService.js';
import ExcelService from '../../services/ExcelService.js';

/**
 * Abstract base class for job platform implementations
 * Provides common functionality and defines interface for platform-specific logic
 */
class BasePlatform {
  constructor(platformName, config) {
    if (new.target === BasePlatform) {
      throw new TypeError('Cannot instantiate abstract class BasePlatform directly');
    }

    this.platformName = platformName;
    this.config = config;
    this.browserService = null;
    this.excelService = null;
    this.applicationCount = 0;
    this.maxApplications = config.application.maxApplicationsPerSession;
    this.delayBetweenApplications = config.application.delayBetweenApplications;
  }

  /**
   * Initialize platform services
   */
  async initialize() {
    try {
      logger.info(`Initializing ${this.platformName} platform`);

      // Initialize browser service
      this.browserService = new BrowserService();
      await this.browserService.initialize(this.platformName);

      // Initialize Excel service
      this.excelService = new ExcelService(this.config.storage.excelOutputPath);
      await this.excelService.initialize();

      logger.info(`${this.platformName} platform initialized successfully`);
    } catch (error) {
      logger.error('Failed to initialize platform', {
        platform: this.platformName,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Abstract method: Login to platform
   * Must be implemented by subclasses
   */
  async login() {
    throw new Error('login() method must be implemented by subclass');
  }

  /**
   * Abstract method: Navigate to opportunities/jobs page
   * Must be implemented by subclasses
   */
  async navigateToOpportunities() {
    throw new Error('navigateToOpportunities() method must be implemented by subclass');
  }

  /**
   * Abstract method: Get list of job postings
   * Must be implemented by subclasses
   * @returns {Promise<Array>} Array of job objects
   */
  async getJobListings() {
    throw new Error('getJobListings() method must be implemented by subclass');
  }

  /**
   * Abstract method: Extract job details
   * Must be implemented by subclasses
   * @param {Object} jobElement - Job element or data
   * @returns {Promise<Object>} Job details
   */
  async extractJobDetails(jobElement) {
    throw new Error('extractJobDetails() method must be implemented by subclass');
  }

  /**
   * Abstract method: Apply to job
   * Must be implemented by subclasses
   * @param {Object} job - Job object
   * @returns {Promise<boolean>} Success status
   */
  async applyToJob(job) {
    throw new Error('applyToJob() method must be implemented by subclass');
  }

  /**
   * Abstract method: Check if already applied
   * Must be implemented by subclasses
   * @param {Object} job - Job object
   * @returns {Promise<boolean>} True if already applied
   */
  async hasAlreadyApplied(job) {
    throw new Error('hasAlreadyApplied() method must be implemented by subclass');
  }

  /**
   * Run the application process
   * Main workflow orchestration
   */
  async run() {
    try {
      logger.info(`Starting job application process on ${this.platformName}`);

      // Login
      await this.login();
      logger.info('Login successful');

      // Navigate to opportunities
      await this.navigateToOpportunities();
      logger.info('Navigated to opportunities page');

      // Close any existing modals before starting
      if (typeof this.closeModal === 'function') {
        await this.closeModal();
      }

      // Process jobs in a continuous loop
      // After each successful application, we refresh the page and re-fetch jobs
      // This ensures we always have fresh job data and applied jobs are filtered out
      while (this.applicationCount < this.maxApplications) {
        // Get job listings (fresh after each page refresh)
        const jobs = await this.getJobListings();
        logger.info(`Found ${jobs.length} job listings`);

        if (jobs.length === 0) {
          logger.info('No more job listings found - all done!');
          break;
        }

        // Process the FIRST job only
        // After successful application, we'll refresh and re-fetch
        const job = jobs[0];
        
        try {
          const beforeCount = this.applicationCount;
          await this.processJob(job);
          
          // If application count increased, we successfully applied
          // The page was already refreshed in processJob, so we'll re-fetch jobs in the next loop iteration
          if (this.applicationCount > beforeCount) {
            logger.info('✅ Application successful, jobs will be re-fetched in next iteration');
            // Delay between applications
            await sleep(this.delayBetweenApplications);
          } else {
            // Job was skipped (already applied on platform), try next job
            logger.info('Job was skipped, moving to next job without refresh');
            // For skipped jobs, we don't refresh, just continue with the rest of the current list
            // This is less ideal but avoids infinite loops if all jobs are already applied
            await sleep(1000);
          }
        } catch (error) {
          logger.error('Error processing job', {
            job: job.title,
            error: error.message,
          });
          // On error, continue to next job without refresh
          await sleep(1000);
          continue;
        }
      }
      
      // Check if max applications reached
      if (this.applicationCount >= this.maxApplications) {
        logger.info('Max applications reached', {
          count: this.applicationCount,
          max: this.maxApplications,
        });
      }

      // Log statistics
      await this.logStatistics();

      logger.info('Job application process completed', {
        platform: this.platformName,
        applicationsSubmitted: this.applicationCount,
      });
    } catch (error) {
      logger.error('Fatal error in run process', {
        platform: this.platformName,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Process individual job
   * @param {Object} job - Job object
   */
  async processJob(job) {
    try {
      logger.info('Processing job', {
        company: job.companyName,
        title: job.jobTitle,
      });

      // Extract full job details
      const jobDetails = await this.extractJobDetails(job);

      // NOTE: Excel duplicate check disabled because platforms (like Instahyre) 
      // already filter to show only un-applied jobs. We trust the platform's own status.
      // Excel is used only for record-keeping, not for duplicate detection.
      
      // // Check if already applied (in Excel)
      // const existsInExcel = await this.excelService.applicationExists(jobDetails.jobUrl);
      // if (existsInExcel) {
      //   logger.info('Already applied (found in Excel)', {
      //     company: jobDetails.companyName,
      //   });
      //   return;
      // }

      // Check if already applied (on platform)
      const appliedOnPlatform = await this.hasAlreadyApplied(jobDetails);
      if (appliedOnPlatform) {
        logger.info('Already applied (found on platform)', {
          company: jobDetails.companyName,
        });
        return;
      }

      // Apply to job
      const success = await this.applyToJob(jobDetails);

      if (success) {
        // Save to Excel
        await this.saveApplication(jobDetails);
        this.applicationCount++;
        
        logger.info('Successfully applied to job', {
          company: jobDetails.companyName,
          title: jobDetails.jobTitle,
          count: this.applicationCount,
        });
        
        // CRITICAL: Refresh the page to clear Angular scope state
        // This ensures the next job's data loads correctly (not stale data from this job)
        // After refresh, Instahyre automatically filters out applied jobs
        logger.info('🔄 Refreshing page to clear state and load fresh jobs...');
        await this.navigateToOpportunities();
        logger.info('✅ Page refreshed, ready for next job');
      } else {
        logger.warn('Failed to apply to job', {
          company: jobDetails.companyName,
        });
      }
    } catch (error) {
      logger.error('Error in processJob', {
        error: error.message,
        job: job.companyName,
      });
      throw error;
    } finally {
      // Always close modal after processing job (whether success or failure)
      if (typeof this.closeModal === 'function') {
        await this.closeModal();
      }
    }
  }

  /**
   * Save application to Excel
   * @param {Object} jobDetails - Job details object
   */
  async saveApplication(jobDetails) {
    try {
      const application = {
        id: generateId(),
        platform: this.platformName,
        companyName: jobDetails.companyName,
        jobTitle: jobDetails.jobTitle,
        hiringPerson: jobDetails.hiringPerson || 'N/A',
        jobUrl: jobDetails.jobUrl,
        status: 'Applied',
        notes: jobDetails.notes || '',
      };

      await this.excelService.addApplication(application);
    } catch (error) {
      logger.error('Failed to save application', {
        error: error.message,
        job: jobDetails.companyName,
      });
      throw error;
    }
  }

  /**
   * Log statistics
   */
  async logStatistics() {
    try {
      const stats = this.excelService.getStatistics();
      logger.info('Application Statistics', stats);
    } catch (error) {
      logger.error('Failed to log statistics', { error: error.message });
    }
  }

  /**
   * Cleanup resources
   */
  async cleanup() {
    try {
      logger.info(`Cleaning up ${this.platformName} platform`);

      if (this.browserService) {
        await this.browserService.close();
      }

      if (this.excelService) {
        await this.excelService.close();
      }

      logger.info('Cleanup completed');
    } catch (error) {
      logger.error('Error during cleanup', { error: error.message });
      throw error;
    }
  }

  /**
   * Get page instance
   * @returns {Page} Playwright page
   */
  getPage() {
    if (!this.browserService) {
      throw new Error('Browser service not initialized');
    }
    return this.browserService.getPage();
  }

  /**
   * Wait for element
   * @param {string} selector - CSS selector
   * @param {Object} options - Wait options
   */
  async waitForElement(selector, options = {}) {
    const page = this.getPage();
    await page.waitForSelector(selector, {
      timeout: 30000,
      ...options,
    });
  }

  /**
   * Click element safely
   * @param {string} selector - CSS selector
   * @param {Object} options - Click options
   */
  async clickElement(selector, options = {}) {
    const page = this.getPage();
    await page.click(selector, options);
    await sleep(500); // Small delay after click
  }

  /**
   * Type text safely
   * @param {string} selector - CSS selector
   * @param {string} text - Text to type
   * @param {Object} options - Type options
   */
  async typeText(selector, text, options = {}) {
    const page = this.getPage();
    await page.fill(selector, text, options);
    await sleep(300); // Small delay after typing
  }

  /**
   * Get text content
   * @param {string} selector - CSS selector
   * @returns {Promise<string>}
   */
  async getTextContent(selector) {
    const page = this.getPage();
    return await page.textContent(selector);
  }

  /**
   * Take screenshot for debugging
   * @param {string} name - Screenshot name
   */
  async takeScreenshot(name) {
    if (this.browserService) {
      await this.browserService.screenshot(`${this.platformName}_${name}`);
    }
  }
}

export default BasePlatform;

