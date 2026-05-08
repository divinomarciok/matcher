const fs = require('fs');
const path = require('path');

describe('Logging Service', () => {
  const logDir = path.join(__dirname, 'temp_logs_jest');

  beforeAll(() => {
    process.env.LOG_DIR = logDir;
    if (fs.existsSync(logDir)) {
      fs.rmSync(logDir, { recursive: true, force: true });
    }
  });

  afterAll(() => {
    if (fs.existsSync(logDir)) {
      fs.rmSync(logDir, { recursive: true, force: true });
    }
    delete process.env.LOG_DIR;
  });

  it('should create the log directory if it does not exist', () => {
    // Re-requiring logging.js to trigger the directory creation logic
    jest.isolateModules(() => {
      require('../src/logging');
    });
    expect(fs.existsSync(logDir)).toBe(true);
  });

  it('should create the log file with date pattern in the specified directory', (done) => {
    let logger;
    jest.isolateModules(() => {
      logger = require('../src/logging');
    });

    const testMessage = 'Jest logging test message';
    logger.info(testMessage);

    // Give some time for winston to write to file
    setTimeout(() => {
      const date = new Date().toISOString().split('T')[0];
      const logFile = path.join(logDir, `matcher-${date}.log`);
      expect(fs.existsSync(logFile)).toBe(true);
      const content = fs.readFileSync(logFile, 'utf8');
      expect(content).toContain(testMessage);
      done();
    }, 200);
  });
});
