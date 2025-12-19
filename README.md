# 🚀 Job Application Automation System

An intelligent, scalable, and maintainable automation system for applying to jobs across multiple platforms. Built with JavaScript and Playwright, following industry best practices and design patterns.

## 📋 Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Supported Platforms](#supported-platforms)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Adding New Platforms](#adding-new-platforms)
- [Development](#development)
- [Troubleshooting](#troubleshooting)
- [Best Practices](#best-practices)
- [License](#license)

## ✨ Features

- 🎯 **Multi-Platform Support**: Easily extensible architecture for multiple job platforms
- 🔐 **OAuth Authentication**: Secure Google OAuth integration
- 📊 **Excel Data Persistence**: Automatic tracking of applications with hiring manager details
- 🤖 **Smart Detection**: Avoids duplicate applications
- 📸 **Screenshot Debugging**: Automatic screenshots for troubleshooting
- 🔄 **Retry Mechanism**: Built-in retry logic for network failures
- 📝 **Comprehensive Logging**: Detailed logs with Winston
- 🏗️ **SOLID Principles**: Clean, maintainable, and extensible codebase
- 🎨 **Design Patterns**: Factory, Strategy, and Template Method patterns
- 🛡️ **Anti-Detection**: Browser fingerprint protection

## 🏛️ Architecture

The system follows a modular, object-oriented architecture with clear separation of concerns:

```
┌─────────────────────────────────────────────────────┐
│                  Main Application                    │
│                   (index.js)                        │
└────────────────────┬────────────────────────────────┘
                     │
         ┌───────────┴───────────┐
         │                       │
┌────────▼────────┐    ┌────────▼────────┐
│ PlatformFactory │    │ Configuration   │
└────────┬────────┘    └─────────────────┘
         │
         │ creates
         │
┌────────▼──────────────────────────────────────────┐
│              BasePlatform                         │
│        (Abstract Base Class)                      │
│  - initialize()                                   │
│  - run()                                         │
│  - login() [abstract]                            │
│  - getJobListings() [abstract]                   │
│  - applyToJob() [abstract]                       │
└────────┬──────────────────────────────────────────┘
         │
         │ extends
         │
┌────────▼────────┐      ┌──────────────┐
│ InstahyrePlatform│      │ Future:      │
│                 │      │ - Naukri     │
│                 │      │ - Wellfound  │
└─────────────────┘      └──────────────┘

Services Layer:
┌─────────────────┐  ┌──────────────┐
│ BrowserService  │  │ ExcelService │
└─────────────────┘  └──────────────┘
```

### Design Patterns Used

1. **Factory Pattern**: `PlatformFactory` for creating platform instances
2. **Strategy Pattern**: Different platforms implement different strategies
3. **Template Method Pattern**: `BasePlatform` defines the workflow, subclasses implement details
4. **Singleton Pattern**: Services like Logger and Config

## 🌐 Supported Platforms

| Platform | Status | Authentication | Features |
|----------|--------|----------------|----------|
| Instahyre | ✅ Active | Google OAuth | Full support with hiring manager extraction |
| Naukri | 🔜 Planned | Username/Password | Coming soon |
| Wellfound | 🔜 Planned | Username/Password | Coming soon |

## 📦 Prerequisites

- **Node.js**: >= 18.0.0
- **npm**: >= 8.0.0
- **Operating System**: macOS, Linux, or Windows
- **Google Account**: For Instahyre authentication

## 🚀 Installation

1. **Clone the repository**:
```bash
cd /Users/igdclt0242/Documents/Suraj/apply\ agent
```

2. **Install dependencies**:
```bash
npm install
```

3. **Install Playwright browsers**:
```bash
npx playwright install chromium
```

4. **Create environment configuration**:
```bash
cp .env.example .env
```

5. **Edit `.env` file** with your credentials:
```env
NODE_ENV=development
HEADLESS=false
BROWSER_TYPE=chromium

# Instahyre
INSTAHYRE_EMAIL=your-email@gmail.com

# Application Settings
MAX_APPLICATIONS_PER_SESSION=50
DELAY_BETWEEN_APPLICATIONS=2000

# Storage
EXCEL_OUTPUT_PATH=./data/applications.xlsx
```

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment (development/production) | `development` |
| `HEADLESS` | Run browser in headless mode | `false` |
| `BROWSER_TYPE` | Browser type (chromium/firefox/webkit) | `chromium` |
| `INSTAHYRE_EMAIL` | Your Google email for Instahyre | Required |
| `MAX_APPLICATIONS_PER_SESSION` | Maximum applications per run | `50` |
| `DELAY_BETWEEN_APPLICATIONS` | Delay between applications (ms) | `2000` |
| `EXCEL_OUTPUT_PATH` | Path to Excel output file | `./data/applications.xlsx` |
| `LOG_LEVEL` | Logging level | `info` |

### Application Limits

To avoid being rate-limited or flagged:
- Set reasonable `MAX_APPLICATIONS_PER_SESSION` (recommended: 20-50)
- Use `DELAY_BETWEEN_APPLICATIONS` of at least 2000ms (2 seconds)
- Run in non-headless mode initially to monitor behavior

## 💻 Usage

### Basic Usage

```bash
# Run with default platform (Instahyre)
npm start

# Run with specific platform
npm run start:instahyre

# Or use the node command directly
node src/index.js --platform=instahyre
```

### Command Line Options

```bash
# Display help
node src/index.js --help

# Specify platform
node src/index.js --platform=instahyre

# Short form
node src/index.js -p=instahyre
```

### First Run

On the first run:
1. The browser will open (if `HEADLESS=false`)
2. You'll be redirected to Google OAuth
3. **Manual step**: Complete the Google authentication (enter password, 2FA if required)
4. The system will save your authentication state
5. Subsequent runs will use the saved authentication

### What Happens During a Run

1. **Initialization**: Sets up browser, Excel, and platform services
2. **Authentication**: Logs in using saved session or OAuth
3. **Job Discovery**: Scrapes job listings from the opportunities page
4. **Duplicate Check**: Verifies if already applied (Excel + platform check)
5. **Application**: Applies to eligible jobs
6. **Data Persistence**: Saves application details to Excel with hiring manager info
7. **Summary**: Displays statistics and completion report

## 📁 Project Structure

```
apply-agent/
├── src/
│   ├── platforms/              # Platform implementations
│   │   ├── base/
│   │   │   └── BasePlatform.js        # Abstract base class
│   │   ├── instahyre/
│   │   │   └── InstahyrePlatform.js   # Instahyre implementation
│   │   └── PlatformFactory.js         # Factory for platform creation
│   │
│   ├── services/               # Shared services
│   │   ├── BrowserService.js          # Playwright browser management
│   │   └── ExcelService.js            # Excel data persistence
│   │
│   ├── utils/                  # Utility functions
│   │   ├── logger.js                  # Winston logger
│   │   ├── config.js                  # Configuration management
│   │   └── helpers.js                 # Helper functions
│   │
│   └── index.js                # Main entry point
│
├── data/                       # Data storage
│   └── applications.xlsx              # Application records
│
├── logs/                       # Application logs
│   ├── combined.log                   # All logs
│   └── error.log                      # Error logs only
│
├── screenshots/                # Debug screenshots
│
├── .auth/                      # Authentication state (auto-generated)
│
├── .env                        # Environment configuration
├── .gitignore
├── package.json
└── README.md
```

## 🔧 Adding New Platforms

The system is designed for easy extensibility. Follow these steps to add a new platform:

### Step 1: Create Platform Class

Create a new file: `src/platforms/newplatform/NewPlatformPlatform.js`

```javascript
import BasePlatform from '../base/BasePlatform.js';
import logger from '../../utils/logger.js';

class NewPlatformPlatform extends BasePlatform {
  constructor(config) {
    super('newplatform', config);
    this.platformConfig = config.platforms.newplatform;
  }

  async login() {
    // Implement login logic
  }

  async navigateToOpportunities() {
    // Navigate to jobs page
  }

  async getJobListings() {
    // Return array of job elements
  }

  async extractJobDetails(jobElement) {
    // Extract and return job details including hiring person
    return {
      companyName: '',
      jobTitle: '',
      hiringPerson: '',
      jobUrl: '',
      location: '',
      salary: '',
      notes: '',
    };
  }

  async hasAlreadyApplied(job) {
    // Check if already applied
    return false;
  }

  async applyToJob(job) {
    // Apply to job
    return true;
  }
}

export default NewPlatformPlatform;
```

### Step 2: Register in Factory

Add to `src/platforms/PlatformFactory.js`:

```javascript
import NewPlatformPlatform from './newplatform/NewPlatformPlatform.js';

static platforms = {
  instahyre: InstahyrePlatform,
  newplatform: NewPlatformPlatform,  // Add this line
};
```

### Step 3: Add Configuration

Add to `src/utils/config.js`:

```javascript
platforms: {
  newplatform: {
    email: process.env.NEWPLATFORM_EMAIL,
    password: process.env.NEWPLATFORM_PASSWORD,
    url: 'https://www.newplatform.com/',
  },
}
```

### Step 4: Add npm Script

Add to `package.json`:

```json
"scripts": {
  "start:newplatform": "node src/index.js --platform=newplatform"
}
```

That's it! Your new platform is ready to use.

## 🔬 Development

### Running in Development Mode

```bash
# Set environment
export NODE_ENV=development

# Run with visible browser
export HEADLESS=false

# Run application
npm start
```

### Debugging

1. **Enable Debug Logs**:
```env
LOG_LEVEL=debug
```

2. **Check Logs**:
```bash
# View all logs
tail -f logs/combined.log

# View errors only
tail -f logs/error.log
```

3. **Screenshots**: Check `screenshots/` directory for debug screenshots

4. **Browser DevTools**: Run with `HEADLESS=false` and interact with the browser

### Testing Selectors

Use Playwright's code generation:

```bash
npx playwright codegen https://www.instahyre.com/
```

## 🐛 Troubleshooting

### Common Issues

#### 1. Login Fails

**Problem**: Google OAuth doesn't complete

**Solutions**:
- Ensure `INSTAHYRE_EMAIL` is correct in `.env`
- Check if Google account requires 2FA (complete manually on first run)
- Clear auth state: `rm -rf .auth/`
- Run with `HEADLESS=false` to see what's happening

#### 2. No Jobs Found

**Problem**: System reports 0 jobs

**Solutions**:
- Check if Instahyre has matching opportunities for your profile
- Verify you're logged in correctly
- Check screenshots in `screenshots/` directory
- Update job listing selectors if Instahyre changed their HTML

#### 3. Apply Button Not Found

**Problem**: Can't click apply button

**Solutions**:
- Instahyre may have changed their UI
- Check `screenshots/apply_button_not_found.png`
- Update selectors in `InstahyrePlatform.js`

#### 4. Excel File Issues

**Problem**: Can't write to Excel

**Solutions**:
- Ensure `data/` directory exists
- Check file permissions
- Close Excel file if open
- Verify path in `EXCEL_OUTPUT_PATH`

### Rate Limiting

If you're being rate-limited:
- Increase `DELAY_BETWEEN_APPLICATIONS` to 5000ms or more
- Reduce `MAX_APPLICATIONS_PER_SESSION`
- Run at different times of day
- Use residential IP (avoid VPN/datacenter IPs)

## 📊 Excel Output Format

The generated Excel file contains:

| Column | Description |
|--------|-------------|
| ID | Unique application identifier |
| Platform | Platform name (e.g., instahyre) |
| Company Name | Name of the hiring company |
| Job Title | Position title |
| Hiring Person | Name of recruiter/hiring manager |
| Job URL | Link to job posting (clickable) |
| Applied Date | Date of application |
| Status | Application status (Applied/Rejected/Interview/etc.) |
| Notes | Additional information (location, salary, etc.) |

## 🎯 Best Practices

### Ethical Usage

1. **Respect Rate Limits**: Don't overwhelm platforms with requests
2. **Quality Over Quantity**: Only apply to relevant positions
3. **Terms of Service**: Ensure automation is allowed per platform's TOS
4. **Personal Data**: Keep your credentials and data secure

### Performance

1. **Headless Mode**: Use `HEADLESS=true` in production for better performance
2. **Reasonable Delays**: Balance speed with platform limits
3. **Session Management**: Reuse authentication to avoid repeated logins
4. **Error Handling**: Let the system retry failed operations

### Security

1. **Environment Variables**: Never commit `.env` file
2. **Auth State**: Add `.auth/` to `.gitignore` (already done)
3. **Credentials**: Use environment variables, not hardcoded values
4. **Updates**: Keep dependencies updated for security patches

## 📈 Future Enhancements

- [ ] Add support for Naukri.com
- [ ] Add support for Wellfound (AngelList)
- [ ] Implement LinkedIn integration
- [ ] Add resume customization per job
- [ ] Email notifications for successful applications
- [ ] Dashboard for tracking applications
- [ ] AI-powered job matching
- [ ] Cover letter generation
- [ ] Application status tracking
- [ ] Interview scheduler integration

## 🤝 Contributing

Contributions are welcome! To contribute:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-platform`
3. Implement your changes following the existing patterns
4. Test thoroughly
5. Submit a pull request

## 📄 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🙏 Acknowledgments

- Playwright team for excellent browser automation
- ExcelJS for Excel manipulation
- Winston for logging capabilities

## 📧 Support

For issues, questions, or suggestions:
- Open an issue on GitHub
- Check existing issues for solutions
- Review troubleshooting section

---

**⚠️ Disclaimer**: This tool is for educational purposes. Always comply with platform terms of service and applicable laws. Use responsibly and ethically.

**Made with ❤️ for job seekers**



