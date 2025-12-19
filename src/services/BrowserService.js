import { chromium, firefox, webkit } from 'playwright';
import path from 'path';
import fs from 'fs/promises';
import logger from '../utils/logger.js';
import config from '../utils/config.js';

/**
 * Service for managing Playwright browser instances
 * Handles browser lifecycle and session management
 */
class BrowserService {
  constructor(options = {}) {
    this.options = {
      browserType: options.browserType || config.browser.type,
      headless: options.headless ?? config.browser.headless,
      slowMo: options.slowMo || config.browser.slowMo,
      timeout: options.timeout || config.browser.timeout,
    };
    
    this.browser = null;
    this.context = null;
    this.page = null;
    this.authStatePath = path.join(process.cwd(), '.auth');
  }

  /**
   * Initialize browser instance
   * @param {string} platform - Platform name for session storage
   */
  async initialize(platform = 'default') {
    try {
      logger.info('Initializing browser', { 
        type: this.options.browserType,
        headless: this.options.headless 
      });

      // Select browser type
      const browserType = this.getBrowserType();

      // Launch browser with anti-detection arguments
      this.browser = await browserType.launch({
        headless: this.options.headless,
        slowMo: this.options.slowMo,
        args: [
          '--disable-blink-features=AutomationControlled',
          '--disable-features=IsolateOrigins,site-per-process',
          '--disable-infobars',
          '--disable-dev-shm-usage',
          '--disable-background-timer-throttling',
          '--disable-backgrounding-occluded-windows',
          '--disable-renderer-backgrounding',
          '--disable-web-security',
          '--disable-features=VizDisplayCompositor',
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--window-size=1920,1080',
          '--start-maximized',
        ],
        ignoreDefaultArgs: ['--enable-automation'],
      });

      // Create context with authentication state if available
      const contextOptions = {
        viewport: { width: 1920, height: 1080 },
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        locale: 'en-US',
        timezoneId: 'America/New_York',
        permissions: ['geolocation', 'notifications'],
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
        colorScheme: 'light',
        extraHTTPHeaders: {
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Encoding': 'gzip, deflate, br',
          'DNT': '1',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
        },
      };

      // Try to load existing auth state
      const authFile = path.join(this.authStatePath, `${platform}.json`);
      const authExists = await this.fileExists(authFile);
      
      if (authExists) {
        contextOptions.storageState = authFile;
        logger.info('Loading authentication state', { platform });
      }

      this.context = await this.browser.newContext(contextOptions);
      
      // Set default timeout
      this.context.setDefaultTimeout(this.options.timeout);
      this.context.setDefaultNavigationTimeout(this.options.timeout);

      // Create page
      this.page = await this.context.newPage();

      // Add anti-detection measures
      await this.addAntiDetection();

      logger.info('Browser initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize browser', { error: error.message });
      throw error;
    }
  }

  /**
   * Get browser type based on configuration
   * @returns {Object} Playwright browser type
   */
  getBrowserType() {
    switch (this.options.browserType) {
      case 'firefox':
        return firefox;
      case 'webkit':
        return webkit;
      case 'chromium':
      default:
        return chromium;
    }
  }

  /**
   * Add comprehensive anti-detection scripts to page
   */
  async addAntiDetection() {
    try {
      // Comprehensive anti-detection script
      await this.page.addInitScript(() => {
        // 1. Override navigator.webdriver (most important!)
        Object.defineProperty(navigator, 'webdriver', {
          get: () => undefined,
        });

        // 2. Override navigator properties
        Object.defineProperty(navigator, 'plugins', {
          get: () => [
            {
              0: { type: "application/x-google-chrome-pdf", suffixes: "pdf", description: "Portable Document Format" },
              description: "Portable Document Format",
              filename: "internal-pdf-viewer",
              length: 1,
              name: "Chrome PDF Plugin"
            },
            {
              0: { type: "application/pdf", suffixes: "pdf", description: "Portable Document Format" },
              description: "Portable Document Format",
              filename: "mhjfbmdgcfjbbpaeojofohoefgiehjai",
              length: 1,
              name: "Chrome PDF Viewer"
            },
            {
              0: { type: "application/x-nacl", suffixes: "", description: "Native Client Executable" },
              1: { type: "application/x-pnacl", suffixes: "", description: "Portable Native Client Executable" },
              description: "",
              filename: "internal-nacl-plugin",
              length: 2,
              name: "Native Client"
            }
          ],
        });

        Object.defineProperty(navigator, 'languages', {
          get: () => ['en-US', 'en'],
        });

        Object.defineProperty(navigator, 'platform', {
          get: () => 'MacIntel',
        });

        Object.defineProperty(navigator, 'vendor', {
          get: () => 'Google Inc.',
        });

        // 3. Chrome runtime
        window.chrome = {
          runtime: {},
          loadTimes: function() {},
          csi: function() {},
          app: {}
        };

        // 4. Permissions
        const originalQuery = window.navigator.permissions.query;
        window.navigator.permissions.query = (parameters) => (
          parameters.name === 'notifications' ?
            Promise.resolve({ state: Notification.permission }) :
            originalQuery(parameters)
        );

        // 5. Override toString to hide proxy
        const originalToString = Function.prototype.toString;
        Function.prototype.toString = function() {
          if (this === window.navigator.permissions.query) {
            return 'function query() { [native code] }';
          }
          return originalToString.call(this);
        };

        // 6. Add missing properties that real browsers have
        Object.defineProperty(navigator, 'connection', {
          get: () => ({
            effectiveType: '4g',
            rtt: 50,
            downlink: 10,
            saveData: false
          }),
        });

        Object.defineProperty(navigator, 'deviceMemory', {
          get: () => 8,
        });

        Object.defineProperty(navigator, 'hardwareConcurrency', {
          get: () => 8,
        });

        // 7. Battery API
        navigator.getBattery = () => Promise.resolve({
          charging: true,
          chargingTime: 0,
          dischargingTime: Infinity,
          level: 1
        });

        // 8. Override console.debug (some detection scripts check this)
        const originalDebug = console.debug;
        console.debug = function() {
          // Silently ignore or call original
          return originalDebug.apply(this, arguments);
        };

        // 9. Add missing window properties
        window.Notification = window.Notification || function() {};
        window.Notification.permission = 'default';

        // 10. Media devices
        if (navigator.mediaDevices) {
          navigator.mediaDevices.enumerateDevices = () => Promise.resolve([
            { deviceId: "default", kind: "audioinput", label: "Default - Microphone", groupId: "default" },
            { deviceId: "default", kind: "videoinput", label: "Default - Camera", groupId: "default" }
          ]);
        }
      });

      logger.debug('Comprehensive anti-detection measures added');
    } catch (error) {
      logger.warn('Failed to add anti-detection measures', { error: error.message });
    }
  }

  /**
   * Save authentication state
   * @param {string} platform - Platform name
   */
  async saveAuthState(platform) {
    try {
      await fs.mkdir(this.authStatePath, { recursive: true });
      const authFile = path.join(this.authStatePath, `${platform}.json`);
      await this.context.storageState({ path: authFile });
      logger.info('Authentication state saved', { platform });
    } catch (error) {
      logger.error('Failed to save auth state', { error: error.message });
      throw error;
    }
  }

  /**
   * Clear authentication state
   * @param {string} platform - Platform name
   */
  async clearAuthState(platform) {
    try {
      const authFile = path.join(this.authStatePath, `${platform}.json`);
      const exists = await this.fileExists(authFile);
      
      if (exists) {
        await fs.unlink(authFile);
        logger.info('Authentication state cleared', { platform });
      }
    } catch (error) {
      logger.error('Failed to clear auth state', { error: error.message });
    }
  }

  /**
   * Navigate to URL
   * @param {string} url - URL to navigate to
   * @param {Object} options - Navigation options
   */
  async goto(url, options = {}) {
    try {
      await this.page.goto(url, {
        waitUntil: 'domcontentloaded',
        ...options,
      });
      logger.debug('Navigated to URL', { url });
    } catch (error) {
      logger.error('Failed to navigate', { url, error: error.message });
      throw error;
    }
  }

  /**
   * Wait for selector
   * @param {string} selector - CSS selector
   * @param {Object} options - Wait options
   */
  async waitForSelector(selector, options = {}) {
    try {
      await this.page.waitForSelector(selector, {
        timeout: this.options.timeout,
        ...options,
      });
    } catch (error) {
      logger.error('Selector not found', { selector, error: error.message });
      throw error;
    }
  }

  /**
   * Take screenshot
   * @param {string} name - Screenshot name
   * @returns {Promise<string>} Path to screenshot
   */
  async screenshot(name) {
    try {
      const screenshotDir = path.join(process.cwd(), 'screenshots');
      await fs.mkdir(screenshotDir, { recursive: true });
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `${name}_${timestamp}.png`;
      const filepath = path.join(screenshotDir, filename);
      
      await this.page.screenshot({ path: filepath, fullPage: true });
      logger.info('Screenshot saved', { path: filepath });
      
      return filepath;
    } catch (error) {
      logger.error('Failed to take screenshot', { error: error.message });
      throw error;
    }
  }

  /**
   * Check if file exists
   * @param {string} filePath - Path to check
   * @returns {Promise<boolean>}
   */
  async fileExists(filePath) {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get current page
   * @returns {Page} Playwright page instance
   */
  getPage() {
    if (!this.page) {
      throw new Error('Browser not initialized. Call initialize() first.');
    }
    return this.page;
  }

  /**
   * Get browser context
   * @returns {BrowserContext} Playwright context instance
   */
  getContext() {
    if (!this.context) {
      throw new Error('Browser not initialized. Call initialize() first.');
    }
    return this.context;
  }

  /**
   * Close browser
   */
  async close() {
    try {
      if (this.page) {
        await this.page.close();
      }
      if (this.context) {
        await this.context.close();
      }
      if (this.browser) {
        await this.browser.close();
      }
      logger.info('Browser closed successfully');
    } catch (error) {
      logger.error('Error closing browser', { error: error.message });
      throw error;
    }
  }

  /**
   * Check if browser is initialized
   * @returns {boolean}
   */
  isInitialized() {
    return this.browser !== null && this.page !== null;
  }
}

export default BrowserService;

