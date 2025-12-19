import BasePlatform from '../base/BasePlatform.js';
import logger from '../../utils/logger.js';
import { sleep, retry } from '../../utils/helpers.js';
import fs from 'fs';
import path from 'path';

/**
 * Instahyre platform implementation
 * Handles job application automation for Instahyre.com
 */
class InstahyrePlatform extends BasePlatform {
  constructor(config) {
    super('instahyre', config);
    this.platformConfig = config.platforms.instahyre;
    this.baseUrl = this.platformConfig.url;
    this.opportunitiesUrl = this.platformConfig.opportunitiesUrl;
  }

  /**
   * Login to Instahyre using username/password
   */
  async login() {
    try {
      const page = this.getPage();
      
      logger.info('Checking if already logged in');
      await page.goto(this.opportunitiesUrl, { waitUntil: 'domcontentloaded' });
      await sleep(3000);

      // Check if we're truly logged in
      const currentUrl = page.url();
      
      const loginIndicators = [
        '.opportunity-card',
        '[class*="opportunity"]',
        'text=/Logout/i',
        '[class*="profile"]',
        'text=/My Profile/i',
      ];

      let isLoggedIn = false;
      if (currentUrl.includes('/candidate/opportunities') || currentUrl.includes('/candidate/')) {
        for (const indicator of loginIndicators) {
          try {
            const element = await page.$(indicator);
            if (element) {
              isLoggedIn = true;
              logger.info('Already logged in', { indicator });
              break;
            }
          } catch (error) {
            continue;
          }
        }
      }
      
      if (isLoggedIn) {
        logger.info('Login verified - session is active');
        await this.browserService.saveAuthState(this.platformName);
        return;
      }

      // Not logged in, proceed with username/password login
      logger.info('Not logged in, proceeding with username/password authentication');

      // Navigate to login page
      logger.info('Navigating to login page');
      await page.goto(this.platformConfig.loginUrl || 'https://www.instahyre.com/login/', { 
        waitUntil: 'domcontentloaded' 
      });
      await sleep(2000);

      logger.info('On login page');

      // Look for email/username input field
      const emailSelectors = [
        'input[type="email"]',
        'input[name="email"]',
        'input[id*="email"]',
        'input[placeholder*="email" i]',
        'input[name="username"]',
        'input[type="text"]',
      ];

      let emailInput = null;
      for (const selector of emailSelectors) {
        emailInput = await page.$(selector);
        if (emailInput) {
          logger.info('Found email input field', { selector });
          break;
        }
      }

      if (!emailInput) {
        logger.error('Could not find email input field');
        throw new Error('Email input field not found on login page');
      }

      // Fill in email
      logger.info('Filling in email');
      await emailInput.fill(this.platformConfig.email);
      await sleep(500);

      // Look for password input field
      const passwordSelectors = [
        'input[type="password"]',
        'input[name="password"]',
        'input[id*="password"]',
        'input[placeholder*="password" i]',
      ];

      let passwordInput = null;
      for (const selector of passwordSelectors) {
        passwordInput = await page.$(selector);
        if (passwordInput) {
          logger.info('Found password input field', { selector });
          break;
        }
      }

      if (!passwordInput) {
        logger.error('Could not find password input field');
        throw new Error('Password input field not found on login page');
      }

      // Fill in password
      logger.info('Filling in password');
      await passwordInput.fill(this.platformConfig.password);
      await sleep(500);

      // Look for login/submit button
      const submitSelectors = [
        'button[type="submit"]',
        'button:has-text("Login")',
        'button:has-text("Log in")',
        'button:has-text("Sign in")',
        'button:has-text("Sign In")',
        'input[type="submit"]',
        'button[class*="submit"]',
        'button[class*="login"]',
      ];

      let submitButton = null;
      for (const selector of submitSelectors) {
        submitButton = await page.$(selector);
        if (submitButton) {
          logger.info('Found submit button', { selector });
          break;
        }
      }

      if (!submitButton) {
        logger.warn('Could not find submit button, trying Enter key');
        await passwordInput.press('Enter');
      } else {
        logger.info('Clicking login button');
        await submitButton.click();
      }

      // Wait for login to complete
      logger.info('Waiting for login to complete...');
      await sleep(3000);

      // Check if login was successful
      try {
        await page.waitForURL('**/candidate/**', { timeout: 15000 });
        logger.info('Login successful - redirected to candidate area');
      } catch (error) {
        // Check current URL and page content
        const currentUrl = page.url();
        logger.debug('Current URL after login attempt', { url: currentUrl });
        
        // Check for error messages
        const errorSelectors = [
          'text=/incorrect/i',
          'text=/invalid/i',
          'text=/wrong/i',
          'text=/error/i',
          '[class*="error"]',
          '[class*="alert"]',
        ];

        let errorFound = false;
        for (const selector of errorSelectors) {
          const errorEl = await page.$(selector);
          if (errorEl) {
            const errorText = await errorEl.textContent();
            logger.error('Login error detected', { error: errorText });
            errorFound = true;
            break;
          }
        }

        if (errorFound) {
          throw new Error('Login failed - incorrect credentials or error on page');
        }

        // Maybe we're already logged in but on a different page
        if (currentUrl.includes('instahyre.com') && !currentUrl.includes('login')) {
          logger.info('Login appears successful - on Instahyre page');
        } else {
          logger.error('Login may have failed - unexpected page');
          throw new Error('Login failed - did not redirect to expected page');
        }
      }

      // Save authentication state
      await this.browserService.saveAuthState(this.platformName);
    } catch (error) {
      logger.error('Login failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Handle Google OAuth in same page (not popup)
   * @param {Page} page - Current page
   */
  async handleGoogleOAuthSamePage(page) {
    try {
      await page.waitForLoadState('domcontentloaded');
      logger.info('On Google OAuth page, attempting to fill email');

      // Check if email input is present
      const emailInput = await page.$('input[type="email"]');
      
      if (emailInput) {
        // Fill email
        logger.info('Filling in email address');
        await page.fill('input[type="email"]', this.platformConfig.email);
        await sleep(1000);
        
        // Click next button
        const nextButtonSelectors = [
          'button:has-text("Next")',
          '#identifierNext',
          'button[type="button"]',
        ];
        
        for (const selector of nextButtonSelectors) {
          const nextButton = await page.$(selector);
          if (nextButton) {
            await nextButton.click();
            logger.info('Clicked Next button after email');
            await sleep(3000);
            break;
          }
        }
        
        // Now on password page or account selection
        await page.waitForLoadState('domcontentloaded');
        
        // Check if password is needed
        const passwordInput = await page.$('input[type="password"]');
        if (passwordInput) {
          logger.warn('Password input detected - manual intervention required');
          logger.info('='.repeat(70));
          logger.info('MANUAL PASSWORD ENTRY REQUIRED');
          logger.info('='.repeat(70));
          logger.info('Please enter your Google password in the browser window');
          logger.info('The system will wait for you to complete login...');
          logger.info('='.repeat(70));
          
          // Wait for redirect back to Instahyre
          await page.waitForURL('**/instahyre.com/**', { timeout: 120000 });
          logger.info('Successfully authenticated and redirected back to Instahyre');
        }
      } else {
        // Account selection page
        logger.info('On account selection page');
        
        // Look for the account with matching email
        const accountSelectors = [
          `div[data-identifier="${this.platformConfig.email}"]`,
          `[data-email="${this.platformConfig.email}"]`,
          `text=${this.platformConfig.email}`,
        ];

        let accountFound = false;
        for (const selector of accountSelectors) {
          try {
            const element = await page.$(selector);
            if (element) {
              await element.click();
              logger.info('Selected Google account');
              accountFound = true;
              await sleep(2000);
              break;
            }
          } catch (error) {
            continue;
          }
        }
        
        if (!accountFound) {
          logger.warn('Could not find account automatically');
          logger.info('Please select your Google account manually in the browser');
        }
        
        // Wait for redirect back to Instahyre
        await page.waitForURL('**/instahyre.com/**', { timeout: 120000 });
        logger.info('Successfully authenticated and redirected back to Instahyre');
      }
      
      // Save auth state after successful login
      await this.browserService.saveAuthState(this.platformName);
      
    } catch (error) {
      logger.error('Error handling Google OAuth in same page', { error: error.message });
      throw error;
    }
  }

  /**
   * Handle Google OAuth popup (legacy method for popup-based OAuth)
   * @param {Page} popup - Popup page
   */
  async handleGoogleOAuth(popup) {
    try {
      await popup.waitForLoadState('domcontentloaded');
      logger.info('Handling Google OAuth');

      // Check if email input is present
      const emailInput = await popup.$('input[type="email"]');
      
      if (emailInput) {
        // Enter email
        await popup.fill('input[type="email"]', this.platformConfig.email);
        await sleep(500);
        
        // Click next
        await popup.click('button:has-text("Next"), #identifierNext');
        await sleep(2000);

        logger.info('Email entered, waiting for password or account selection');
        
        // Wait for either password input or account selection
        await popup.waitForLoadState('domcontentloaded');
        
        // Check if password is needed (for first-time login)
        const passwordInput = await popup.$('input[type="password"]');
        if (passwordInput) {
          logger.warn('Password input detected - manual intervention required');
          logger.info('Please enter your password manually in the browser window');
          // Wait for manual password entry and login
          await sleep(60000);
        }
      } else {
        // Account selection page
        logger.info('Account selection page detected');
        
        // Look for the account with matching email
        const accountSelectors = [
          `div[data-identifier="${this.platformConfig.email}"]`,
          `[data-email="${this.platformConfig.email}"]`,
          `text=${this.platformConfig.email}`,
        ];

        for (const selector of accountSelectors) {
          try {
            const element = await popup.$(selector);
            if (element) {
              await element.click();
              logger.info('Selected Google account');
              break;
            }
          } catch (error) {
            continue;
          }
        }
      }

      // Wait for popup to close (indicates successful auth)
      await popup.waitForEvent('close', { timeout: 60000 });
      logger.info('Google OAuth completed');
    } catch (error) {
      logger.error('Google OAuth failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Navigate to opportunities page
   */
  async navigateToOpportunities() {
    try {
      const page = this.getPage();
      logger.info('Navigating to opportunities page');
      
      await page.goto(this.opportunitiesUrl, { 
        waitUntil: 'domcontentloaded',
        timeout: 30000 
      });
      
      await sleep(3000); // Wait for dynamic content to load

      logger.info('Arrived at opportunities page');
    } catch (error) {
      logger.error('Failed to navigate to opportunities', { error: error.message });
      throw error;
    }
  }

  /**
   * Extract job details from job element
   * @param {ElementHandle} jobElement - Job element
   * @returns {Promise<Object>} Job details
   */
  async extractJobDetails(jobElement) {
    const startTime = Date.now(); // Define at function scope so it's available in catch block
    try {
      const page = this.getPage();
      
      // Log job element info before clicking
      const jobElementInfo = await jobElement.evaluate((el) => ({
        tagName: el.tagName,
        className: el.className.substring(0, 100),
        isVisible: el.offsetParent !== null,
        boundingBox: el.getBoundingClientRect(),
      }));
      logger.info('=== STARTING extractJobDetails ===', { 
        jobElement: jobElementInfo,
        timestamp: new Date().toISOString()
      });
      
      // Check if any modal is already open before clicking
      const existingModal = await page.$('[ng-controller="employerProfileModalCtrl"]');
      const existingBackdrop = await page.$('[ng-click="closeApplyModal()"]');
      
      if (existingModal || existingBackdrop) {
        const isModalVisible = existingModal ? await existingModal.isVisible().catch(() => false) : false;
        const isBackdropVisible = existingBackdrop ? await existingBackdrop.isVisible().catch(() => false) : false;
        
        logger.warn('⚠️ Modal/Backdrop exists before clicking job!', { 
          modalVisible: isModalVisible,
          backdropVisible: isBackdropVisible 
        });
        
        if (isModalVisible || isBackdropVisible) {
          logger.error('❌ A modal/backdrop is open and will block the click! Closing it first...');
          await this.closeModal();
          await sleep(1000); // Give time for modal to fully close
        }
      }
      
      logger.info('📍 Step 1: Clicking on job element...');
      
      // Click on the job to view details
      try {
        await jobElement.click();
        logger.info('✅ Job element clicked successfully', { 
          timeElapsed: `${Date.now() - startTime}ms` 
        });
      } catch (clickError) {
        logger.error('❌ Failed to click job element', { 
          error: clickError.message,
          timeElapsed: `${Date.now() - startTime}ms` 
        });
        throw clickError;
      }
      
      logger.info('⏳ Waiting 2 seconds for modal to appear...');
      await sleep(2000);
      logger.info('✅ Wait complete', { timeElapsed: `${Date.now() - startTime}ms` });

      // Wait for job details to load
      logger.info('📍 Step 2: Waiting for page to load...');
      await page.waitForLoadState('domcontentloaded');
      logger.info('✅ Page load state: domcontentloaded', { 
        timeElapsed: `${Date.now() - startTime}ms` 
      });
      await sleep(2000);
      logger.info('✅ Additional wait complete', { 
        timeElapsed: `${Date.now() - startTime}ms` 
      });
      
      // Wait for Angular controller to initialize (indicated by bar-actions div)
      logger.info('📍 Step 3: Waiting for Angular controllers to initialize...');
      try {
        await page.waitForSelector('.bar-actions, [ng-controller="candidateOpportunityCtrl"]', {
          timeout: 10000,
          state: 'visible'
        });
        logger.info('✅ Angular controller initialized', { 
          timeElapsed: `${Date.now() - startTime}ms` 
        });
        
        // Check Angular scope state
        const angularState = await page.evaluate(() => {
          const barActions = document.querySelector('.bar-actions[ng-controller="candidateOpportunityCtrl"]');
          if (barActions && typeof angular !== 'undefined') {
            const scope = angular.element(barActions).scope();
            return {
              hasScope: !!scope,
              hasOpp: !!scope?.opp,
              interviewStatus: scope?.opp?.interview_status,
              isActive: scope?.opp?.is_active,
              offerStatuses: scope?.OFFER_STATUSES,
            };
          }
          return { error: 'Angular or scope not found' };
        }).catch(err => ({ error: err.message }));
        
        logger.info('🔍 Angular scope state', angularState);
        
        await sleep(1000); // Extra time for Angular bindings
        logger.info('✅ Angular bindings settled', { 
          timeElapsed: `${Date.now() - startTime}ms` 
        });
      } catch (error) {
        logger.warn('⚠️ Timeout waiting for Angular controller, continuing anyway', {
          error: error.message,
          timeElapsed: `${Date.now() - startTime}ms`
        });
      }

      // DEBUGGING: Save the entire page HTML to understand structure
      // No scrolling needed - Angular submitChoice works without scrolling
      logger.info('📍 Step 4: Modal loaded, ready to extract details');
      await sleep(500);

      // CRITICAL: Extract unique job ID from Angular scope
      // Instahyre opens jobs in a modal, so page.url() is ALWAYS the same!
      // We need a unique identifier per job
      const uniqueJobId = await page.evaluate(() => {
        try {
          const element = document.querySelector('[ng-controller="candidateOpportunityCtrl"]');
          if (!element || typeof angular === 'undefined') {
            return null;
          }
          
          const scope = angular.element(element).scope();
          if (!scope || !scope.opp) {
            return null;
          }
          
          // Return the opportunity ID
          return scope.opp.id || scope.opp.opportunity_id || null;
        } catch (e) {
          return null;
        }
      });
      
      // Extract job details
      const jobDetails = {
        companyName: 'Unknown',
        jobTitle: 'Unknown',
        hiringPerson: 'N/A',
        jobUrl: uniqueJobId ? `https://www.instahyre.com/opportunity/${uniqueJobId}` : page.url(),
        location: 'Unknown',
        salary: 'N/A',
        notes: '',
      };

      // Extract company name
      try {
        const companySelectors = [
          '[class*="company-name"]',
          '[class*="employer-name"]',
          'h2[class*="company"]',
          '[data-testid*="company"]',
        ];

        for (const selector of companySelectors) {
          const element = await page.$(selector);
          if (element) {
            jobDetails.companyName = (await element.textContent()).trim();
            break;
          }
        }
      } catch (error) {
        logger.debug('Could not extract company name', { error: error.message });
      }

      // Extract job title
      try {
        const titleSelectors = [
          'h1[class*="title"]',
          '[class*="job-title"]',
          '[class*="position-title"]',
          'h1',
        ];

        for (const selector of titleSelectors) {
          const element = await page.$(selector);
          if (element) {
            jobDetails.jobTitle = (await element.textContent()).trim();
            break;
          }
        }
      } catch (error) {
        logger.debug('Could not extract job title', { error: error.message });
      }

      // Extract hiring person/recruiter name
      try {
        const hiringPersonSelectors = [
          '[class*="recruiter"]',
          '[class*="hiring-manager"]',
          '[class*="contact-person"]',
          'text=/Posted by/i',
          'text=/Recruiter/i',
          '[class*="posted-by"]',
        ];

        for (const selector of hiringPersonSelectors) {
          const element = await page.$(selector);
          if (element) {
            let text = (await element.textContent()).trim();
            // Clean up the text
            text = text.replace(/Posted by|Recruiter:|Contact:/gi, '').trim();
            if (text && text.length > 0 && text.length < 100) {
              jobDetails.hiringPerson = text;
              break;
            }
          }
        }

        // Alternative: Look for name in specific sections
        if (jobDetails.hiringPerson === 'N/A') {
          const contactSection = await page.$('[class*="contact"], [class*="recruiter-info"]');
          if (contactSection) {
            const text = await contactSection.textContent();
            // Extract name patterns (First Last)
            const nameMatch = text.match(/([A-Z][a-z]+ [A-Z][a-z]+)/);
            if (nameMatch) {
              jobDetails.hiringPerson = nameMatch[1];
            }
          }
        }
      } catch (error) {
        logger.debug('Could not extract hiring person', { error: error.message });
      }

      // Extract location
      try {
        const locationSelectors = [
          '[class*="location"]',
          '[class*="job-location"]',
          'svg[class*="location"] + span',
        ];

        for (const selector of locationSelectors) {
          const element = await page.$(selector);
          if (element) {
            jobDetails.location = (await element.textContent()).trim();
            break;
          }
        }
      } catch (error) {
        logger.debug('Could not extract location', { error: error.message });
      }

      // Extract salary
      try {
        const salarySelectors = [
          '[class*="salary"]',
          '[class*="compensation"]',
          'text=/₹|LPA/i',
        ];

        for (const selector of salarySelectors) {
          const element = await page.$(selector);
          if (element) {
            jobDetails.salary = (await element.textContent()).trim();
            break;
          }
        }
      } catch (error) {
        logger.debug('Could not extract salary', { error: error.message });
      }

      // Ensure we have a unique URL for Excel tracking
      // If we still have the generic page URL, create a unique one from company + job title
      if (!uniqueJobId && jobDetails.jobUrl === page.url()) {
        const companySlug = jobDetails.companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const titleSlug = jobDetails.jobTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        jobDetails.jobUrl = `https://www.instahyre.com/job/${companySlug}/${titleSlug}`;
        logger.info('Created unique job URL from company + title', {
          url: jobDetails.jobUrl
        });
      }

      // Add notes
      jobDetails.notes = `Location: ${jobDetails.location}, Salary: ${jobDetails.salary}`;

      const totalTime = Date.now() - startTime;
      logger.info('✅ Successfully extracted job details', {
        company: jobDetails.companyName,
        title: jobDetails.jobTitle,
        hiringPerson: jobDetails.hiringPerson,
        totalTime: `${totalTime}ms`
      });
      
      logger.info('=== COMPLETED extractJobDetails ===', {
        timestamp: new Date().toISOString(),
        duration: `${totalTime}ms`
      });

      return jobDetails;
    } catch (error) {
      const totalTime = Date.now() - startTime;
      logger.error('❌ Failed to extract job details', { 
        error: error.message,
        stack: error.stack?.split('\n').slice(0, 3).join('\n'),
        duration: `${totalTime}ms`
      });
      logger.error('=== FAILED extractJobDetails ===', {
        timestamp: new Date().toISOString(),
        duration: `${totalTime}ms`
      });
      // Close modal on error so it doesn't block next job
      await this.closeJobModal();
      throw error;
    }
  }

  /**
   * Check if already applied to this job on platform
   * @param {Object} job - Job details
   * @returns {Promise<boolean>}
   */
  async hasAlreadyApplied(job) {
    try {
      const page = this.getPage();
      
      // CRITICAL FIX: We need to verify the Angular scope has loaded the CURRENT job's data
      // Sometimes the scope still contains the PREVIOUS job's data (which we just applied to)
      // So we need to match the job title to ensure we're checking the right job
      const expectedJobTitle = job.jobTitle.toLowerCase().trim();
      
      // Use Angular scope to check the actual application status
      // This is more reliable than searching for text
      const applicationStatus = await page.evaluate((expectedTitle) => {
        try {
          const element = document.querySelector('[ng-controller="candidateOpportunityCtrl"]');
          if (!element || typeof angular === 'undefined') {
            return { available: true, reason: 'Angular not found, assuming available' };
          }
          
          const scope = angular.element(element).scope();
          if (!scope || !scope.opp) {
            return { available: true, reason: 'Scope not found, assuming available' };
          }
          
          // CRITICAL: Verify the scope contains the CURRENT job by comparing job titles
          const scopeJobTitle = (scope.opp.job?.title || scope.opp.job_title || scope.opp.position || '').toLowerCase().trim();
          
          if (!scopeJobTitle.includes(expectedTitle) && !expectedTitle.includes(scopeJobTitle)) {
            // The scope doesn't match the current job - Angular hasn't refreshed yet
            // This happens when we apply to Job #1 (status becomes ACCEPTED), 
            // then click Job #2, but Angular still shows Job #1's data
            return {
              available: true,
              reason: 'Scope contains different job (stale data), assuming available',
              scopeTitle: scopeJobTitle,
              expectedTitle: expectedTitle
            };
          }
          
          // Check the interview status
          // PENDING (0) = Available to apply
          // ACCEPTED (1) = Already applied and accepted
          // DECLINED (2) = Already applied and declined
          const status = scope.opp.interview_status;
          const OFFER_STATUSES = scope.OFFER_STATUSES || { PENDING: 0, ACCEPTED: 1, DECLINED: 2 };
          
          // If status is ACCEPTED, we've already applied and been accepted
          if (status === OFFER_STATUSES.ACCEPTED) {
            return { 
              available: false, 
              reason: 'Already applied - status is ACCEPTED',
              status: 'ACCEPTED'
            };
          }
          
          // For PENDING or DECLINED, the job is available to apply
          // PENDING means it's a new opportunity we haven't responded to
          // DECLINED means we declined it before, but it's still active (we can re-apply if is_active)
          return { 
            available: true, 
            reason: `Status is ${status === OFFER_STATUSES.PENDING ? 'PENDING' : 'DECLINED'} - available to apply`,
            status: status === OFFER_STATUSES.PENDING ? 'PENDING' : 'DECLINED',
            isActive: scope.opp.is_active
          };
          
        } catch (e) {
          return { 
            available: true, 
            reason: 'Error checking status, assuming available',
            error: e.message 
          };
        }
      }, expectedJobTitle);
      
      logger.info('📊 Application status check:', applicationStatus);
      
      if (!applicationStatus.available) {
        logger.info('Job already applied (found on platform)', { 
          reason: applicationStatus.reason,
          status: applicationStatus.status 
        });
        return true;
      }

      return false;
    } catch (error) {
      logger.error('Error checking if applied', { error: error.message });
      return false; // Assume not applied if check fails
    }
  }

  /**
   * Apply to job
   * @param {Object} job - Job details
   * @returns {Promise<boolean>} Success status
   */
  async applyToJob(job) {
    try {
      const page = this.getPage();
      
      logger.info('🎯 Attempting to apply to job', {
        company: job.companyName,
        title: job.jobTitle,
      });

      // No scrolling needed - Angular submitChoice works directly
      logger.info('📍 Step 1: Waiting for Angular to load the CORRECT job data...');
      
      // CRITICAL: Wait for Angular scope to load the CURRENT job's data
      // Sometimes the scope still contains the PREVIOUS job's data (which we just applied to)
      const expectedJobTitle = job.jobTitle.toLowerCase().trim();
      let retries = 0;
      const maxRetries = 10;
      
      while (retries < maxRetries) {
        const scopeCheck = await page.evaluate((expectedTitle) => {
          try {
            const element = document.querySelector('[ng-controller="candidateOpportunityCtrl"]');
            if (!element || typeof angular === 'undefined') {
              return { ready: false, reason: 'Angular not found' };
            }
            
            const scope = angular.element(element).scope();
            if (!scope || !scope.opp || !scope.opp.job) {
              return { ready: false, reason: 'Scope or job not found' };
            }
            
            const scopeJobTitle = (scope.opp.job.title || scope.opp.job_title || scope.opp.job.designation || '').toLowerCase().trim();
            
            // Check if the scope contains the expected job
            if (scopeJobTitle.includes(expectedTitle) || expectedTitle.includes(scopeJobTitle)) {
              return { 
                ready: true, 
                scopeTitle: scopeJobTitle,
                expectedTitle: expectedTitle
              };
            }
            
            return { 
              ready: false, 
              reason: 'Job title mismatch',
              scopeTitle: scopeJobTitle,
              expectedTitle: expectedTitle
            };
          } catch (e) {
            return { ready: false, reason: e.message };
          }
        }, expectedJobTitle);
        
        if (scopeCheck.ready) {
          logger.info('✅ Angular scope loaded with correct job data', {
            scopeTitle: scopeCheck.scopeTitle,
            expectedTitle: scopeCheck.expectedTitle,
            retriesNeeded: retries
          });
          break;
        }
        
        logger.info('⏳ Waiting for Angular to refresh scope...', {
          attempt: retries + 1,
          reason: scopeCheck.reason,
          scopeTitle: scopeCheck.scopeTitle,
          expectedTitle: scopeCheck.expectedTitle
        });
        
        await sleep(1000);
        retries++;
      }
      
      if (retries >= maxRetries) {
        logger.warn('⚠️ Angular scope never loaded correct job data, proceeding anyway...', {
          maxRetries
        });
      }
      
      logger.info('📍 Step 2: Calling Angular submitChoice function...');
      await sleep(500);
      
      // PRIMARY STRATEGY: Call Angular's submitChoice function directly
      // This bypasses the ng-if conditional rendering that hides the button
      const directCallResult = await page.evaluate(() => {
        try {
          // Find the Angular controller element
          const element = document.querySelector('[ng-controller="candidateOpportunityCtrl"]');
          
          if (!element) {
            return { success: false, reason: 'candidateOpportunityCtrl element not found' };
          }
          
          if (typeof angular === 'undefined') {
            return { success: false, reason: 'Angular is not defined' };
          }
          
          const scope = angular.element(element).scope();
          
          if (!scope) {
            return { success: false, reason: 'Could not get Angular scope' };
          }
          
          if (!scope.opp) {
            return { 
              success: false, 
              reason: 'scope.opp not found',
              scopeKeys: Object.keys(scope).filter(k => !k.startsWith('$')).slice(0, 10)
            };
          }
          
          if (typeof scope.submitChoice !== 'function') {
            return { 
              success: false, 
              reason: 'submitChoice is not a function',
              scopeFunctions: Object.keys(scope).filter(k => typeof scope[k] === 'function').slice(0, 10)
            };
          }
          
          // Log current state for debugging
          const currentState = {
            interview_status: scope.opp.interview_status,
            is_active: scope.opp.is_active,
            company: scope.opp.employer?.name || 'unknown',
            position: scope.opp.job?.designation || 'unknown',
          };
          
          // Call submitChoice(opp, true) - the 'true' means "apply"
          scope.submitChoice(scope.opp, true);
          
          // Trigger Angular digest if not already in progress
          if (!scope.$$phase) {
            scope.$apply();
          }
          
          return { 
            success: true, 
            method: 'submitChoice called directly',
            state: currentState
          };
          
        } catch (e) {
          return { 
            success: false, 
            reason: e.message,
            stack: e.stack?.split('\\n').slice(0, 3).join('\\n')
          };
        }
      });
      
      logger.info('📊 Direct Angular call result:', directCallResult);
      
      if (directCallResult.success) {
        logger.info('✅ Application submitted via direct Angular call!');
        await sleep(1000);
        
        // Handle any confirmation dialog or external application modal (with timeout)
        logger.info('📍 Step 3: Handling post-application confirmation...');
        await Promise.race([
          this.handleApplicationConfirmation(),
          sleep(5000) // Max 5 seconds for confirmation handling
        ]);
        logger.info('✅ Confirmation handling complete (or timed out)');
        
        logger.info('✅ Application process complete!');
        return true;
      }
      
      // If direct call failed, log why and try fallback methods
      logger.warn('⚠️ Direct Angular call failed, trying fallback methods...', {
        reason: directCallResult.reason
      });
      
      // FALLBACK: Try to find and click the button/div
      // Define all selectors upfront
      const angularApplySelectors = [
        'div.apply[ng-click*="submitChoice"]',
        '[ng-click*="submitChoice(opp, true)"]',
        'div[ng-click*="submitChoice"]',
        '.bar-actions .apply',
        '[ng-controller="candidateOpportunityCtrl"] .apply',
      ];
      
      const buttonSelectors = [
        'button.btn-primary:has-text("Apply")',
        'button.new-btn:has-text("Apply")',
        'button:has-text("Apply")',
        'button:has-text("Apply Now")',
        '.bar-actions button',
        '[class*="apply"] button',
      ];
      
      let applyElement = null;
      let usedSelector = null;
      
      // Try Angular div selectors first
      for (const selector of angularApplySelectors) {
        try {
          const elements = await page.$$(selector);
          for (const element of elements) {
            const isVisible = await element.isVisible().catch(() => false);
            if (isVisible) {
              applyElement = element;
              usedSelector = selector;
              logger.info('Found Angular apply div', { selector });
              break;
            }
          }
          if (applyElement) break;
        } catch (error) {
          continue;
        }
      }
      
      // If Angular div not found, try finding the button directly
      if (!applyElement) {
        logger.info('Angular div not found, looking for Apply button');
        
        for (const selector of buttonSelectors) {
          const buttons = await page.$$(selector);
          for (const button of buttons) {
            const isVisible = await button.isVisible().catch(() => false);
            if (isVisible) {
              applyElement = button;
              usedSelector = selector;
              logger.info('Found apply button', { selector, isVisible });
              break;
            }
          }
          if (applyElement) break;
        }
      }

      if (!applyElement) {
        logger.warn('Apply element not found - likely not rendered due to Angular ng-if condition');
        
        // Try to diagnose and fix the issue
        logger.info('Attempting to fix Angular scope to force Apply button rendering');
        
        try {
          const manipulationResult = await page.evaluate(() => {
            try {
              const element = document.querySelector('[ng-controller="candidateOpportunityCtrl"]');
              if (!element || typeof angular === 'undefined') {
                return { success: false, reason: 'Angular not found' };
              }
              
              const scope = angular.element(element).scope();
              if (!scope || !scope.opp) {
                return { success: false, reason: 'Scope or opp not found' };
              }
              
              // Log current status
              const originalStatus = scope.opp.interview_status;
              const originalActive = scope.opp.is_active;
              
              // Try to find OFFER_STATUSES
              let PENDING_STATUS = 1; // Common default value
              if (scope.OFFER_STATUSES && scope.OFFER_STATUSES.PENDING) {
                PENDING_STATUS = scope.OFFER_STATUSES.PENDING;
              }
              
              // Force the status to PENDING to make Apply button render
              scope.opp.interview_status = PENDING_STATUS;
              scope.opp.is_active = true;
              
              // Trigger Angular digest cycle to update the UI
              scope.$apply();
              
              return {
                success: true,
                originalStatus,
                originalActive,
                newStatus: PENDING_STATUS,
                reason: 'Scope manipulated successfully'
              };
            } catch (e) {
              return { success: false, reason: e.message };
            }
          });
          
          logger.info('Angular scope manipulation result', manipulationResult);
          
          if (manipulationResult.success) {
            // Wait for Angular to update the DOM
            await sleep(1000);
            
            // Try to find the Apply element again
            for (const selector of angularApplySelectors.concat(buttonSelectors)) {
              const elements = await page.$$(selector);
              for (const element of elements) {
                const isVisible = await element.isVisible().catch(() => false);
                if (isVisible) {
                  applyElement = element;
                  usedSelector = selector;
                  logger.info('Apply element found after scope manipulation!', { selector });
                  break;
                }
              }
              if (applyElement) break;
            }
          }
        } catch (error) {
          logger.error('Failed to manipulate Angular scope', { error: error.message });
        }
        
        // If still not found, try to call submitChoice directly
        if (!applyElement) {
          logger.info('Apply button still not found, attempting direct Angular function call');
          
          try {
            const directCallResult = await page.evaluate(() => {
              try {
                const element = document.querySelector('[ng-controller="candidateOpportunityCtrl"]');
                if (element && typeof angular !== 'undefined') {
                  const scope = angular.element(element).scope();
                  if (scope && scope.submitChoice && scope.opp) {
                    // Call submitChoice(opp, true) directly
                    scope.submitChoice(scope.opp, true);
                    return { success: true, method: 'submitChoice called directly' };
                  }
                }
                return { success: false, reason: 'submitChoice function not found' };
              } catch (e) {
                return { success: false, reason: e.message };
              }
            });
            
            logger.info('Direct Angular function call result', directCallResult);
            
            if (directCallResult.success) {
              logger.info('Application submitted via direct Angular call');
              await sleep(2000);
              
              // Handle any confirmation
              await this.handleApplicationConfirmation();
              
              return true; // Success!
            }
          } catch (error) {
            logger.error('Failed to call Angular function directly', { error: error.message });
          }
          
          logger.error('All methods to trigger Apply failed');
          return false;
        }
      }
      
      // Rename for clarity
      const applyButton = applyElement;

      // Check if button is disabled
      const isDisabled = await applyButton.evaluate((el) => el.disabled).catch(() => false);
      if (isDisabled) {
        logger.warn('Apply button is disabled');
        return false;
      }

      // Try multiple strategies to click the Apply button
      logger.info('Attempting to click Apply button');
      
      let clickSuccess = false;
      
      // Strategy 1: Scroll into view and click normally
      try {
        await applyButton.scrollIntoViewIfNeeded();
        await sleep(500);
        logger.info('Scrolled Apply button into view');
        await applyButton.click({ timeout: 5000 });
        clickSuccess = true;
        logger.info('Strategy 1 successful: Normal click');
      } catch (error) {
        logger.warn('Strategy 1 failed (normal click)', { error: error.message });
      }
      
      // Strategy 2: Force click (bypass actionability checks)
      if (!clickSuccess) {
        try {
          logger.info('Trying Strategy 2: Force click');
          await applyButton.click({ force: true, timeout: 5000 });
          clickSuccess = true;
          logger.info('Strategy 2 successful: Force click');
        } catch (error) {
          logger.warn('Strategy 2 failed (force click)', { error: error.message });
        }
      }
      
      // Strategy 3: JavaScript click
      if (!clickSuccess) {
        try {
          logger.info('Trying Strategy 3: JavaScript click');
          await applyButton.evaluate((el) => el.click());
          clickSuccess = true;
          logger.info('Strategy 3 successful: JavaScript click');
        } catch (error) {
          logger.warn('Strategy 3 failed (JS click)', { error: error.message });
        }
      }
      
      // Strategy 4: Dispatch click event
      if (!clickSuccess) {
        try {
          logger.info('Trying Strategy 4: Dispatch click event');
          await applyButton.evaluate((el) => {
            const event = new MouseEvent('click', {
              view: window,
              bubbles: true,
              cancelable: true,
            });
            el.dispatchEvent(event);
          });
          clickSuccess = true;
          logger.info('Strategy 4 successful: Dispatched click event');
        } catch (error) {
          logger.warn('Strategy 4 failed (dispatch event)', { error: error.message });
        }
      }
      
      if (!clickSuccess) {
        logger.error('All click strategies failed for Apply button');
        return false;
      }
      
      await sleep(2000);

      // Handle any confirmation dialog or additional steps
      await this.handleApplicationConfirmation();

      logger.info('Application submitted successfully');

      return true;
    } catch (error) {
      logger.error('Failed to apply to job', {
        error: error.message,
        company: job.companyName,
      });
      return false;
    } finally {
      // Always close the modal after applying (success or failure)
      await this.closeJobModal();
    }
  }

  /**
   * Close the job details modal
   */
  async closeJobModal() {
    try {
      const page = this.getPage();
      logger.info('Attempting to close job details modal');
      
      // Try multiple methods to close the modal
      const closeSelectors = [
        '[ng-click="closeApplyModal()"]',
        '.application-modal-backdrop',
        '[class*="modal-backdrop"]',
        '[class*="close"]',
        'button[aria-label="Close"]',
        '.modal-close',
        'button:has-text("×")',
      ];
      
      for (const selector of closeSelectors) {
        try {
          const closeBtn = await page.$(selector);
          if (closeBtn) {
            const isVisible = await closeBtn.isVisible().catch(() => false);
            if (isVisible) {
              await closeBtn.click({ timeout: 2000 });
              logger.info('Closed modal using selector', { selector });
              await sleep(1000);
              return;
            }
          }
        } catch (error) {
          continue;
        }
      }
      
      // If no close button found, try pressing Escape key
      logger.info('No close button found, trying Escape key');
      await page.keyboard.press('Escape');
      await sleep(1000);
      
      // Check if modal is still visible
      const modalStillVisible = await page.$('[ng-controller="employerProfileModalCtrl"]');
      if (modalStillVisible) {
        const isVisible = await modalStillVisible.isVisible().catch(() => false);
        if (isVisible) {
          logger.warn('Modal still visible after close attempt');
          // Try clicking the backdrop forcefully
          const backdrop = await page.$('.application-modal-backdrop, [class*="backdrop"]');
          if (backdrop) {
            await backdrop.click({ force: true, timeout: 2000 }).catch(() => {});
          }
        } else {
          logger.info('Modal closed successfully');
        }
      } else {
        logger.info('Modal closed successfully');
      }
      
    } catch (error) {
      logger.debug('Error closing modal', { error: error.message });
      // Don't throw - we want to continue even if close fails
    }
  }

  /**
   * Handle any confirmation dialogs after clicking apply
   */
  async handleApplicationConfirmation() {
    try {
      const page = this.getPage();
      await sleep(500);

      logger.info('Looking for confirmation buttons...');
      
      // Look for confirmation buttons (with short timeout)
      const confirmSelectors = [
        'button:has-text("Confirm")',
        'button:has-text("Yes")',
        'button:has-text("Submit")',
        'button:has-text("Send Application")',
      ];

      let foundConfirm = false;
      for (const selector of confirmSelectors) {
        try {
          const element = await page.$(selector);
          if (element && await element.isVisible().catch(() => false)) {
            await element.click({ timeout: 2000 });
            logger.info('Clicked confirmation button', { selector });
            await sleep(500);
            foundConfirm = true;
            break;
          }
        } catch (err) {
          continue;
        }
      }

      if (!foundConfirm) {
        logger.info('No confirmation button found (this is normal)');
      }

      // Close any success modals (with short timeout)
      logger.info('Looking for close buttons...');
      const closeSelectors = [
        'button:has-text("Close")',
        'button:has-text("OK")',
        '[class*="modal-close"]',
        '[class*="close-button"]',
      ];

      let foundClose = false;
      for (const selector of closeSelectors) {
        try {
          const element = await page.$(selector);
          if (element && await element.isVisible().catch(() => false)) {
            await element.click({ timeout: 2000 });
            logger.info('Closed confirmation modal', { selector });
            await sleep(500);
            foundClose = true;
            break;
          }
        } catch (err) {
          continue;
        }
      }

      if (!foundClose) {
        logger.info('No close button found (this is normal)');
      }
      
    } catch (error) {
      logger.info('No confirmation dialog found', { error: error.message });
    }
  }

  /**
   * Get list of job postings (with pagination support)
   * @returns {Promise<Array>} Array of job elements
   */
  async getJobListings() {
    const allJobs = [];
    let hasMorePages = true;
    let pageNumber = 1;

    while (hasMorePages && allJobs.length < this.maxApplications) {
      logger.info(`Fetching jobs from page ${pageNumber}`);
      
      const jobsOnPage = await this.getJobListingsFromCurrentPage();
      
      if (jobsOnPage.length === 0) {
        logger.info('No more jobs found');
        break;
      }

      allJobs.push(...jobsOnPage);
      
      // Try to navigate to next page
      hasMorePages = await this.goToNextPage();
      
      if (hasMorePages) {
        pageNumber++;
        await sleep(2000);
      }
    }

    logger.info(`Total jobs collected: ${allJobs.length}`);
    return allJobs;
  }

  /**
   * Get jobs from current page only
   * @returns {Promise<Array>}
   */
  async getJobListingsFromCurrentPage() {
    try {
      const page = this.getPage();
      
      // Wait for page to fully load
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {
        logger.debug('Network idle timeout, continuing anyway');
      });
      await sleep(3000);

      logger.info('Analyzing page structure to find job listings...');

      // Try comprehensive selectors
      const jobListSelectors = [
        // Specific Instahyre patterns
        '[class*="opportunity"]',
        '[class*="job"]',
        '[id*="opportunity"]',
        '[id*="job"]',
        
        // Common card patterns
        '[class*="card"]',
        '[class*="item"]',
        '[class*="listing"]',
        
        // Data attributes
        '[data-testid*="job"]',
        '[data-testid*="opportunity"]',
        '[data-test*="job"]',
        
        // Semantic HTML
        'article',
        '[role="article"]',
        
        // List items that might be jobs
        'li[class*="item"]',
        'div[class*="row"]',
      ];

      let jobs = [];
      let usedSelector = null;
      
      for (const selector of jobListSelectors) {
        jobs = await page.$$(selector);
        if (jobs.length > 0) {
          usedSelector = selector;
          logger.info(`Found ${jobs.length} potential elements using: ${selector}`);
          
          // Filter out elements that are too small (likely not job cards)
          const filteredJobs = [];
          for (const job of jobs) {
            try {
              const box = await job.boundingBox();
              if (box && box.height > 50) { // Must be at least 50px tall
                filteredJobs.push(job);
              }
            } catch (e) {
              continue;
            }
          }
          
          if (filteredJobs.length > 0) {
            jobs = filteredJobs;
            logger.info(`After filtering by size: ${jobs.length} jobs`);
            break;
          }
        }
      }

      // Try finding clickable job links
      if (jobs.length === 0) {
        logger.info('Trying to find job links by href pattern...');
        
        const linkPatterns = [
          'a[href*="/opportunity/"]',
          'a[href*="/job/"]',
          'a[href*="/employer/"]',
          'a[href*="/company/"]',
        ];
        
        for (const pattern of linkPatterns) {
          const links = await page.$$(pattern);
          if (links.length > 0) {
            jobs = links;
            usedSelector = pattern;
            logger.info(`Found ${jobs.length} job links using: ${pattern}`);
            break;
          }
        }
      }

      // Last resort: analyze page content
      if (jobs.length === 0) {
        logger.warn('Standard selectors failed, analyzing page content...');
        
        // Get page text to see if there ARE jobs mentioned
        const bodyText = await page.textContent('body');
        const hasJobKeywords = /job|opportunity|position|role|hiring|company/i.test(bodyText);
        
        logger.info('Page analysis', {
          hasJobKeywords,
          textLength: bodyText.length,
          url: page.url()
        });
        
        // Try to get ALL divs and filter by content
        logger.info('Trying content-based detection...');
        const allDivs = await page.$$('div');
        
        for (const div of allDivs.slice(0, 100)) { // Check first 100 divs
          try {
            const text = await div.textContent();
            const innerHTML = await div.innerHTML();
            
            // Check if this div looks like a job card
            const hasCompany = /company|employer|organization/i.test(text);
            const hasRole = /engineer|developer|manager|designer|analyst/i.test(text);
            const hasLocation = /remote|bangalore|mumbai|delhi|location/i.test(text);
            const isClickable = innerHTML.includes('href') || innerHTML.includes('onclick');
            
            if ((hasCompany || hasRole) && text.length > 50 && text.length < 1000) {
              jobs.push(div);
            }
          } catch (e) {
            continue;
          }
        }
        
        if (jobs.length > 0) {
          logger.info(`Found ${jobs.length} potential jobs via content analysis`);
          usedSelector = 'content-based';
        }
      }

      if (jobs.length === 0) {
        logger.warn('No job listings found on the page');
        
        // Debug: Log what IS on the page
        const allLinks = await page.$$('a');
        const allButtons = await page.$$('button');
        const allCards = await page.$$('[class*="card"]');
        
        logger.info('Page structure', {
          totalLinks: allLinks.length,
          totalButtons: allButtons.length,
          totalCards: allCards.length,
          url: page.url()
        });
        
        // Check for "no jobs" messages
        const noJobsMessages = [
          'text=/no.*opportunities/i',
          'text=/no.*jobs/i',
          'text=/no.*matches/i',
          'text=/coming soon/i',
        ];

        for (const selector of noJobsMessages) {
          const element = await page.$(selector);
          if (element) {
            const text = await element.textContent();
            logger.info('No opportunities message found', { message: text });
            return [];
          }
        }
        
        logger.error('Could not find job listings - page structure may have changed');
        logger.info('Please check screenshot: screenshots/no_jobs_found_detailed_*.png');
      } else {
        logger.info(`Successfully found ${jobs.length} jobs using: ${usedSelector}`);
      }

      return jobs;
    } catch (error) {
      logger.error('Failed to get job listings', { error: error.message });
      throw error;
    }
  }

  /**
   * Navigate to next page of job listings
   * @returns {Promise<boolean>} True if next page exists
   */
  async goToNextPage() {
    try {
      const page = this.getPage();
      
      const nextPageSelectors = [
        'button:has-text("Next")',
        'a:has-text("Next")',
        '[aria-label="Next page"]',
        '.pagination .next',
        'button[class*="next"]',
      ];

      for (const selector of nextPageSelectors) {
        const element = await page.$(selector);
        if (element) {
          const isDisabled = await element.evaluate((el) => 
            el.disabled || el.classList.contains('disabled')
          );
          
          if (!isDisabled) {
            await element.click();
            await sleep(2000);
            logger.info('Navigated to next page');
            return true;
          }
        }
      }

      return false;
    } catch (error) {
      logger.debug('Could not navigate to next page', { error: error.message });
      return false;
    }
  }

  /**
   * Close any open modal dialogs
   */
  async closeModal() {
    try {
      const page = this.getPage();
      logger.info('🔄 Attempting to close job details modal...');

      // CRITICAL: Check if backdrop is visible (this is what blocks clicks!)
      const backdropVisible = await page.$('[ng-click="closeApplyModal()"]')
        .then(el => el ? el.isVisible() : false)
        .catch(() => false);
      
      const modalVisible = await page.$('[ng-controller="employerProfileModalCtrl"]')
        .then(el => el ? el.isVisible() : false)
        .catch(() => false);

      logger.info('📊 Modal state before closing:', { 
        backdropVisible, 
        modalVisible 
      });

      if (!backdropVisible && !modalVisible) {
        logger.info('✅ No modal is open, nothing to close');
        return;
      }

      // Try multiple strategies to close the modal
      const closeStrategies = [
        // 1. Click the actual close button (from user's HTML)
        async () => {
          const closeButton = await page.$('.application-modal-close.back-button-modal-close');
          if (closeButton && await closeButton.isVisible()) {
            logger.info('🎯 Clicking close button (.application-modal-close)...');
            await closeButton.click({ force: true });
            await sleep(1000);
            logger.info('✅ Clicked close button');
            return true;
          }
          return false;
        },
        // 2. Try just .application-modal-close
        async () => {
          const closeButton = await page.$('.application-modal-close');
          if (closeButton && await closeButton.isVisible()) {
            logger.info('🎯 Clicking .application-modal-close...');
            await closeButton.click({ force: true });
            await sleep(1000);
            logger.info('✅ Clicked .application-modal-close');
            return true;
          }
          return false;
        },
        // 3. Click any element with ng-click="closeApplyModal()"
        async () => {
          const closeElements = await page.$$('[ng-click="closeApplyModal()"]');
          for (const element of closeElements) {
            if (await element.isVisible()) {
              logger.info('🎯 Clicking element with ng-click="closeApplyModal()"...');
              await element.click({ force: true });
              await sleep(1000);
              logger.info('✅ Clicked ng-click element');
              return true;
            }
          }
          return false;
        },
        // 4. Click the backdrop
        async () => {
          const backdrop = await page.$('.application-modal-backdrop');
          if (backdrop && await backdrop.isVisible()) {
            logger.info('🎯 Clicking .application-modal-backdrop...');
            await backdrop.click({ force: true });
            await sleep(1000);
            logger.info('✅ Clicked .application-modal-backdrop');
            return true;
          }
          return false;
        },
        // 3. Press Escape key multiple times
        async () => {
          logger.info('⌨️ Pressing Escape key...');
          await page.keyboard.press('Escape');
          await sleep(500);
          await page.keyboard.press('Escape'); // Press twice for safety
          await sleep(500);
          logger.info('✅ Pressed Escape');
          return true;
        },
        // 4. Click close button if exists
        async () => {
          const closeSelectors = [
            'button:has-text("Close")',
            'button:has-text("×")',
            '[class*="close-button"]',
            '[class*="modal-close"]',
            '[aria-label="Close"]',
          ];
          
          for (const selector of closeSelectors) {
            const element = await page.$(selector);
            if (element && await element.isVisible()) {
              logger.info('🎯 Clicking close button:', { selector });
              await element.click();
              await sleep(1000);
              logger.info('✅ Clicked close button');
              return true;
            }
          }
          return false;
        },
        // 5. Click outside the modal using coordinates (top-left corner)
        async () => {
          logger.info('🖱️ Clicking outside modal at coordinates (10, 10)...');
          await page.mouse.click(10, 10);
          await sleep(500);
          logger.info('✅ Clicked outside modal');
          return true;
        },
      ];

      // Try each strategy up to 2 times
      for (let attempt = 1; attempt <= 2; attempt++) {
        logger.info(`🔄 Close attempt ${attempt}/2...`);
        
        for (let i = 0; i < closeStrategies.length; i++) {
          const strategy = closeStrategies[i];
          try {
            await strategy();
            await sleep(1000);
            
            // Verify BOTH modal AND backdrop are actually closed
            const backdropStillVisible = await page.$('[ng-click="closeApplyModal()"]')
              .then(el => el ? el.isVisible() : false)
              .catch(() => false);
            
            const modalStillVisible = await page.$('[ng-controller="employerProfileModalCtrl"]')
              .then(el => el ? el.isVisible() : false)
              .catch(() => false);
            
            logger.info('📊 Modal state after strategy:', { 
              strategy: i + 1,
              backdropStillVisible, 
              modalStillVisible 
            });
            
            if (!backdropStillVisible && !modalStillVisible) {
              logger.info('✅ Modal and backdrop successfully closed and verified!');
              return;
            }
          } catch (error) {
            logger.debug(`⚠️ Close strategy ${i + 1} failed:`, { error: error.message });
          }
        }
      }

      // Final verification
      const backdropFinal = await page.$('[ng-click="closeApplyModal()"]')
        .then(el => el ? el.isVisible() : false)
        .catch(() => false);
      
      const modalFinal = await page.$('[ng-controller="employerProfileModalCtrl"]')
        .then(el => el ? el.isVisible() : false)
        .catch(() => false);

      if (backdropFinal || modalFinal) {
        logger.error('❌ CRITICAL: Modal/backdrop still visible after all close attempts!', {
          backdropVisible: backdropFinal,
          modalVisible: modalFinal
        });
      } else {
        logger.info('✅ Final verification: Modal and backdrop are closed');
      }

    } catch (error) {
      logger.error('❌ Error closing modal', { error: error.message });
    }
  }
}

export default InstahyrePlatform;

