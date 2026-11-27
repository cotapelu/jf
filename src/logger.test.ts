import { describe, it, expect, vi, afterEach } from 'vitest';

type WriteSpy = ReturnType<typeof vi.spyOn>;

function captureWrites(): { stdout: WriteSpy; stderr: WriteSpy } {
  return {
    stdout: vi.spyOn(process.stdout, 'write').mockImplementation(() => true),
    stderr: vi.spyOn(process.stderr, 'write').mockImplementation(() => true),
  };
}

function writtenText(spy: WriteSpy): string {
  return spy.mock.calls.map((call) => String(call[0])).join('');
}

describe('Top-level Logger (src/logger.ts)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('should keep low levels silent but always show warnings and errors', async () => {
    vi.stubEnv('PI_LOG_LEVEL', '');
    vi.stubEnv('PI_LOG_FORMAT', 'pretty');
    vi.resetModules();

    const { logger } = await import('./logger.js');

    const { stdout, stderr } = captureWrites();

    logger.trace('trace');
    logger.debug('debug');
    logger.info('info');
    logger.warn('warn');
    logger.error('error');

    expect(stdout).not.toHaveBeenCalled();
    expect(writtenText(stderr)).toBe('[WARN] warn\n[ERROR] error\n');
  });

  it('should silence every level when PI_LOG_LEVEL is off', async () => {
    vi.stubEnv('PI_LOG_LEVEL', 'off');
    vi.stubEnv('PI_LOG_FORMAT', 'pretty');
    vi.resetModules();

    const { logger } = await import('./logger.js');

    const { stdout, stderr } = captureWrites();

    logger.warn('warn');
    logger.error('error');

    expect(stdout).not.toHaveBeenCalled();
    expect(stderr).not.toHaveBeenCalled();
  });

  it('should log when PI_LOG_LEVEL matches', async () => {
    vi.stubEnv('PI_LOG_LEVEL', 'info');
    vi.stubEnv('PI_LOG_FORMAT', 'pretty');
    vi.resetModules();

    const { logger } = await import('./logger.js');

    const { stdout, stderr } = captureWrites();

    logger.info('hello');

    expect(writtenText(stderr)).toContain('[INFO]');
    expect(writtenText(stderr)).toContain('hello');
    expect(stdout).not.toHaveBeenCalled();
  });

  it('should output JSON when PI_LOG_FORMAT=json', async () => {
    vi.stubEnv('PI_LOG_LEVEL', 'warn');
    vi.stubEnv('PI_LOG_FORMAT', 'json');
    vi.resetModules();

    const { logger } = await import('./logger.js');

    const { stdout, stderr } = captureWrites();

    logger.warn('warning message');

    expect(stdout).not.toHaveBeenCalled();
    const parsed = JSON.parse(writtenText(stderr));
    expect(parsed).toMatchObject({
      level: 'warn',
      message: 'warning message'
    });
    expect(parsed.timestamp).toBeDefined();
  });
});
