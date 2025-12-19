#!/usr/bin/env node

import config, { validateConfig } from './utils/config.js';
import logger from './utils/logger.js';
import PlatformFactory from './platforms/PlatformFactory.js';
import fs from 'fs/promises';
import path from 'path';

/**
 * Main application entry point
 * Orchestrates the job application automation process
 */
class JobApplicationAutomation {
  constructor() {
    this.platform = null;
    this.platformName = null;
  }

  /**
   * Parse command line arguments
   * @returns {Object} Parsed arguments
   */
  parseArguments() {
    const args = process.argv.slice(2);
    const parsedArgs = {
      platform: 'instahyre', // Default platform
      help: false,
    };

    args.forEach((arg) => {
      if (arg === '--help' || arg === '-h') {
        parsedArgs.help = true;
      } else if (arg.startsWith('--platform=')) {
        parsedArgs.platform = arg.split('=')[1];
      } else if (arg.startsWith('-p=')) {
        parsedArgs.platform = arg.split('=')[1];
      }
    });

    return parsedArgs;
  }

  /**
   * Display help message
   */
  displayHelp() {
    const supportedPlatforms = PlatformFactory.getSupportedPlatforms().join(', ');
    
    console.log(`
╔════════════════════════════════════════════════════════════════╗
║        Job Application Automation System                       ║
╚════════════════════════════════════════════════════════════════╝

Usage:
  node src/index.js [options]

Options:
  --platform=<name>    Specify the platform to use (default: instahyre)
  -p=<name>           Short form of --platform
  --help, -h          Display this help message

Supported Platforms:
  ${supportedPlatforms}

Examples:
  node src/index.js --platform=instahyre
  npm run start:instahyre

Environment Configuration:
  Create a .env file based on .env.example with required credentials.

For more information, see README.md
    `);
  }

  /**
   * Setup required directories
   */
  async setupDirectories() {
    const directories = [
      'logs',
      'data',
      'screenshots',
      '.auth',
    ];

    for (const dir of directories) {
      const dirPath = path.join(process.cwd(), dir);
      try {
        await fs.mkdir(dirPath, { recursive: true });
        logger.debug('Directory created/verified', { path: dirPath });
      } catch (error) {
        logger.error('Failed to create directory', { path: dirPath, error: error.message });
        throw error;
      }
    }
  }

  /**
   * Display startup banner
   */
  displayBanner() {
    console.log(`
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║         🚀 Job Application Automation System 🚀                ║
║                                                                ║
║         Platform: ${this.platformName.toUpperCase().padEnd(43)} ║
║         Environment: ${config.env.padEnd(38)} ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
    `);
  }

  /**
   * Display completion summary
   * @param {Object} stats - Statistics object
   */
  displaySummary(stats) {
    console.log(`
╔════════════════════════════════════════════════════════════════╗
║                    Application Summary                         ║
╚════════════════════════════════════════════════════════════════╝

  Platform: ${this.platformName}
  Total Applications: ${stats.total}
  
  By Platform:
${Object.entries(stats.byPlatform || {})
  .map(([platform, count]) => `    - ${platform}: ${count}`)
  .join('\n')}

  By Status:
${Object.entries(stats.byStatus || {})
  .map(([status, count]) => `    - ${status}: ${count}`)
  .join('\n')}

  Data saved to: ${config.storage.excelOutputPath}

╔════════════════════════════════════════════════════════════════╗
║                   ✅ Process Completed                         ║
╚════════════════════════════════════════════════════════════════╝
    `);
  }

  /**
   * Run the application
   */
  async run() {
    try {
      // Parse arguments
      const args = this.parseArguments();

      // Display help if requested
      if (args.help) {
        this.displayHelp();
        process.exit(0);
      }

      this.platformName = args.platform;

      // Display banner
      this.displayBanner();

      // Setup directories
      logger.info('Setting up directories');
      await this.setupDirectories();

      // Validate configuration
      logger.info('Validating configuration');
      validateConfig(this.platformName);

      // Check if platform is supported
      if (!PlatformFactory.isPlatformSupported(this.platformName)) {
        const supportedPlatforms = PlatformFactory.getSupportedPlatforms().join(', ');
        throw new Error(
          `Platform "${this.platformName}" is not supported. ` +
          `Supported platforms: ${supportedPlatforms}`
        );
      }

      // Create platform instance
      logger.info('Creating platform instance');
      this.platform = PlatformFactory.createPlatform(this.platformName, config);

      // Initialize platform
      logger.info('Initializing platform');
      await this.platform.initialize();

      // Run the application process
      logger.info('Starting application process');
      await this.platform.run();

      // Get statistics
      const stats = this.platform.excelService.getStatistics();

      // Display summary
      this.displaySummary(stats);

      // Cleanup
      logger.info('Cleaning up resources');
      await this.platform.cleanup();

      logger.info('Application completed successfully');
      process.exit(0);
    } catch (error) {
      logger.error('Fatal error in application', {
        error: error.message,
        stack: error.stack,
      });

      // Cleanup if platform was initialized
      if (this.platform) {
        try {
          await this.platform.cleanup();
        } catch (cleanupError) {
          logger.error('Error during cleanup', { error: cleanupError.message });
        }
      }

      console.error('\n❌ Application failed. Check logs for details.\n');
      process.exit(1);
    }
  }

  /**
   * Setup signal handlers for graceful shutdown
   */
  setupSignalHandlers() {
    const signals = ['SIGINT', 'SIGTERM', 'SIGQUIT'];
    
    signals.forEach((signal) => {
      process.on(signal, async () => {
        logger.info(`Received ${signal}, shutting down gracefully`);
        
        if (this.platform) {
          try {
            await this.platform.cleanup();
          } catch (error) {
            logger.error('Error during graceful shutdown', { error: error.message });
          }
        }
        
        process.exit(0);
      });
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled promise rejection', {
        reason: reason,
        promise: promise,
      });
      process.exit(1);
    });
  }
}

// Create and run application
const app = new JobApplicationAutomation();
app.setupSignalHandlers();
app.run();



