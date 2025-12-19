import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from project root
const projectRoot = path.resolve(__dirname, '..', '..');
const envPath = path.join(projectRoot, '.env');
dotenv.config({ path: envPath });

/**
 * Application configuration
 */
const config = {
  // Environment
  env: process.env.NODE_ENV || 'development',
  
  // Browser settings
  browser: {
    type: process.env.BROWSER_TYPE || 'chromium',
    headless: process.env.HEADLESS === 'true',
    slowMo: parseInt(process.env.SLOW_MO || '0', 10),
    timeout: parseInt(process.env.BROWSER_TIMEOUT || '60000', 10),
  },

  // Application settings
  application: {
    maxApplicationsPerSession: parseInt(
      process.env.MAX_APPLICATIONS_PER_SESSION || '50',
      10
    ),
    delayBetweenApplications: parseInt(
      process.env.DELAY_BETWEEN_APPLICATIONS || '2000',
      10
    ),
  },

  // Data storage
  storage: {
    excelOutputPath: process.env.EXCEL_OUTPUT_PATH || './data/applications.xlsx',
  },

  // Platform credentials
  platforms: {
    instahyre: {
      email: process.env.INSTAHYRE_EMAIL,
      password: process.env.INSTAHYRE_PASSWORD,
      url: 'https://www.instahyre.com/',
      loginUrl: 'https://www.instahyre.com/login/',
      opportunitiesUrl: 'https://www.instahyre.com/candidate/opportunities/?matching=true',
    },
    // Future platforms can be added here
    naukri: {
      email: process.env.NAUKRI_EMAIL,
      password: process.env.NAUKRI_PASSWORD,
      url: 'https://www.naukri.com/',
    },
    wellfound: {
      email: process.env.WELLFOUND_EMAIL,
      password: process.env.WELLFOUND_PASSWORD,
      url: 'https://wellfound.com/',
    },
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

/**
 * Validates required configuration
 * @param {string} platform - Platform name to validate
 * @throws {Error} If required configuration is missing
 */
export function validateConfig(platform) {
  if (!config.platforms[platform]) {
    throw new Error(`Configuration for platform "${platform}" not found`);
  }

  const platformConfig = config.platforms[platform];
  
  if (platform === 'instahyre') {
    if (!platformConfig.email) {
      throw new Error('INSTAHYRE_EMAIL environment variable is required');
    }
    if (!platformConfig.password) {
      throw new Error('INSTAHYRE_PASSWORD environment variable is required');
    }
  }

  return true;
}

export default config;

