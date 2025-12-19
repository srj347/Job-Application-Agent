import InstahyrePlatform from './instahyre/InstahyrePlatform.js';
import logger from '../utils/logger.js';

/**
 * Factory class for creating platform instances
 * Provides centralized platform management and easy extensibility
 */
class PlatformFactory {
  /**
   * Registry of available platforms
   * Add new platforms here as they are implemented
   */
  static platforms = {
    instahyre: InstahyrePlatform,
    // Future platforms can be added here:
    // naukri: NaukriPlatform,
    // wellfound: WellfoundPlatform,
  };

  /**
   * Create a platform instance
   * @param {string} platformName - Name of the platform
   * @param {Object} config - Configuration object
   * @returns {BasePlatform} Platform instance
   * @throws {Error} If platform is not supported
   */
  static createPlatform(platformName, config) {
    const PlatformClass = this.platforms[platformName.toLowerCase()];

    if (!PlatformClass) {
      const availablePlatforms = Object.keys(this.platforms).join(', ');
      throw new Error(
        `Platform "${platformName}" is not supported. Available platforms: ${availablePlatforms}`
      );
    }

    logger.info('Creating platform instance', { platform: platformName });
    return new PlatformClass(config);
  }

  /**
   * Get list of supported platforms
   * @returns {Array<string>} List of platform names
   */
  static getSupportedPlatforms() {
    return Object.keys(this.platforms);
  }

  /**
   * Check if platform is supported
   * @param {string} platformName - Name of the platform
   * @returns {boolean}
   */
  static isPlatformSupported(platformName) {
    return platformName.toLowerCase() in this.platforms;
  }

  /**
   * Register a new platform
   * Useful for dynamically adding platforms
   * @param {string} platformName - Name of the platform
   * @param {Class} PlatformClass - Platform class
   */
  static registerPlatform(platformName, PlatformClass) {
    if (this.platforms[platformName.toLowerCase()]) {
      logger.warn('Platform already registered, overwriting', { platform: platformName });
    }

    this.platforms[platformName.toLowerCase()] = PlatformClass;
    logger.info('Platform registered', { platform: platformName });
  }
}

export default PlatformFactory;



