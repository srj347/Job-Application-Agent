import ExcelJS from 'exceljs';
import path from 'path';
import fs from 'fs/promises';
import logger from '../utils/logger.js';

/**
 * Service for handling Excel operations
 * Manages persistence of job application data
 */
class ExcelService {
  constructor(filePath) {
    this.filePath = filePath;
    this.workbook = new ExcelJS.Workbook();
    this.worksheet = null;
  }

  /**
   * Initialize Excel workbook and worksheet
   */
  async initialize() {
    try {
      // Ensure directory exists
      const dir = path.dirname(this.filePath);
      await fs.mkdir(dir, { recursive: true });

      // Check if file exists
      const fileExists = await this.fileExists(this.filePath);

      if (fileExists) {
        // Load existing workbook
        await this.workbook.xlsx.readFile(this.filePath);
        this.worksheet = this.workbook.getWorksheet('Applications');
        
        if (!this.worksheet) {
          this.worksheet = this.workbook.addWorksheet('Applications');
          this.setupWorksheet();
        }
        
        logger.info('Loaded existing Excel file', { path: this.filePath });
      } else {
        // Create new workbook
        this.worksheet = this.workbook.addWorksheet('Applications');
        this.setupWorksheet();
        await this.save();
        logger.info('Created new Excel file', { path: this.filePath });
      }
    } catch (error) {
      logger.error('Failed to initialize Excel service', { error: error.message });
      throw error;
    }
  }

  /**
   * Setup worksheet with headers and formatting
   */
  setupWorksheet() {
    // Define columns
    this.worksheet.columns = [
      { header: 'ID', key: 'id', width: 20 },
      { header: 'Platform', key: 'platform', width: 15 },
      { header: 'Company Name', key: 'companyName', width: 30 },
      { header: 'Job Title', key: 'jobTitle', width: 35 },
      { header: 'Hiring Person', key: 'hiringPerson', width: 25 },
      { header: 'Job URL', key: 'jobUrl', width: 60 },
      { header: 'Applied Date', key: 'appliedDate', width: 20 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Notes', key: 'notes', width: 40 },
    ];

    // Style the header row
    this.worksheet.getRow(1).font = { bold: true, size: 12 };
    this.worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4472C4' },
    };
    this.worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    this.worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
    this.worksheet.getRow(1).height = 25;

    // Add auto-filter
    this.worksheet.autoFilter = {
      from: 'A1',
      to: 'I1',
    };

    // Freeze the header row
    this.worksheet.views = [{ state: 'frozen', ySplit: 1 }];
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
   * Add a job application record
   * @param {Object} application - Application data
   * @returns {Promise<void>}
   */
  async addApplication(application) {
    try {
      // Validate data before adding
      const sanitizedApplication = {
        id: String(application.id || '').substring(0, 100),
        platform: String(application.platform || '').substring(0, 50),
        companyName: String(application.companyName || 'Unknown').substring(0, 200),
        jobTitle: String(application.jobTitle || 'Unknown').substring(0, 200),
        hiringPerson: String(application.hiringPerson || 'N/A').substring(0, 200),
        jobUrl: String(application.jobUrl || '').substring(0, 500),
        appliedDate: new Date().toISOString().split('T')[0],
        status: String(application.status || 'Applied').substring(0, 50),
        notes: String(application.notes || '').substring(0, 1000),
      };

      const row = this.worksheet.addRow(sanitizedApplication);

      // Add hyperlink to job URL
      if (sanitizedApplication.jobUrl && sanitizedApplication.jobUrl.length > 0) {
        try {
          const urlCell = row.getCell('jobUrl');
          urlCell.value = {
            text: sanitizedApplication.jobUrl,
            hyperlink: sanitizedApplication.jobUrl,
          };
          urlCell.font = { color: { argb: 'FF0000FF' }, underline: true };
        } catch (linkError) {
          // If hyperlink fails, just use plain text
          logger.warn('Could not add hyperlink, using plain text', { 
            error: linkError.message 
          });
          row.getCell('jobUrl').value = sanitizedApplication.jobUrl;
        }
      }

      await this.save();
      logger.info('Added application to Excel', {
        company: sanitizedApplication.companyName,
        jobTitle: sanitizedApplication.jobTitle,
      });
    } catch (error) {
      logger.error('Failed to add application to Excel', {
        error: error.message,
        stack: error.stack?.split('\n').slice(0, 3).join('\n'),
        application: application.companyName,
      });
      
      // Don't throw - log the error but continue processing
      // This prevents one Excel error from stopping all applications
      logger.warn('Continuing despite Excel error - application not saved to Excel');
    }
  }

  /**
   * Update an existing application record
   * @param {string} id - Application ID
   * @param {Object} updates - Fields to update
   * @returns {Promise<boolean>}
   */
  async updateApplication(id, updates) {
    try {
      let found = false;
      
      this.worksheet.eachRow((row, rowNumber) => {
        if (rowNumber > 1 && row.getCell('id').value === id) {
          Object.keys(updates).forEach((key) => {
            row.getCell(key).value = updates[key];
          });
          found = true;
        }
      });

      if (found) {
        await this.save();
        logger.info('Updated application in Excel', { id });
        return true;
      }
      
      return false;
    } catch (error) {
      logger.error('Failed to update application', { error: error.message, id });
      throw error;
    }
  }

  /**
   * Check if application already exists
   * @param {string} jobUrl - Job URL to check
   * @returns {Promise<boolean>}
   */
  async applicationExists(jobUrl) {
    let exists = false;
    
    this.worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        const cellValue = row.getCell('jobUrl').value;
        const url = typeof cellValue === 'object' ? cellValue.text : cellValue;
        if (url === jobUrl) {
          exists = true;
        }
      }
    });
    
    return exists;
  }

  /**
   * Get all applications
   * @returns {Array<Object>}
   */
  getAllApplications() {
    const applications = [];
    
    this.worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        applications.push({
          id: row.getCell('id').value,
          platform: row.getCell('platform').value,
          companyName: row.getCell('companyName').value,
          jobTitle: row.getCell('jobTitle').value,
          hiringPerson: row.getCell('hiringPerson').value,
          jobUrl: row.getCell('jobUrl').value,
          appliedDate: row.getCell('appliedDate').value,
          status: row.getCell('status').value,
          notes: row.getCell('notes').value,
        });
      }
    });
    
    return applications;
  }

  /**
   * Get statistics
   * @returns {Object}
   */
  getStatistics() {
    const applications = this.getAllApplications();
    
    const stats = {
      total: applications.length,
      byPlatform: {},
      byStatus: {},
    };

    applications.forEach((app) => {
      // Count by platform
      stats.byPlatform[app.platform] = (stats.byPlatform[app.platform] || 0) + 1;
      
      // Count by status
      stats.byStatus[app.status] = (stats.byStatus[app.status] || 0) + 1;
    });

    return stats;
  }

  /**
   * Save workbook to file
   */
  async save() {
    try {
      await this.workbook.xlsx.writeFile(this.filePath);
    } catch (error) {
      logger.error('Failed to save Excel file', { error: error.message });
      throw error;
    }
  }

  /**
   * Close the workbook
   */
  async close() {
    await this.save();
    logger.info('Excel service closed');
  }
}

export default ExcelService;

