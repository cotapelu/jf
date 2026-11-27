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

describe('logger module', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.PI_LOG_LEVEL;
    delete process.env.PI_LOG_FORMAT;
  });

  it('should default to the warn level when PI_LOG_LEVEL is unset', async () => {
    delete process.env.PI_LOG_LEVEL;
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stdout, stderr } = captureWrites();

    logger.info('test');
    logger.error('err');

    expect(stdout).not.toHaveBeenCalled();
    expect(writtenText(stderr)).toBe('[ERROR] err\n');
  });

  it('should enable the configured level and every more severe level', async () => {
    process.env.PI_LOG_LEVEL = 'warn';
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stdout, stderr } = captureWrites();

    logger.warn('warn msg');
    logger.info('info msg');

    expect(writtenText(stderr)).toBe('[WARN] warn msg\n');
    expect(stdout).not.toHaveBeenCalled();
  });

  it('should use pretty format by default', async () => {
    process.env.PI_LOG_LEVEL = 'info';
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stdout, stderr } = captureWrites();
    logger.info('hello');

    expect(writtenText(stderr)).toBe('[INFO] hello\n');
    expect(stdout).not.toHaveBeenCalled();
  });

  it('should use JSON format when PI_LOG_FORMAT=json', async () => {
    process.env.PI_LOG_LEVEL = 'debug';
    process.env.PI_LOG_FORMAT = 'json';
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stdout, stderr } = captureWrites();
    logger.debug('msg', { key: 'value' });

    expect(stdout).not.toHaveBeenCalled();
    const parsed = JSON.parse(writtenText(stderr));
    expect(parsed.level).toBe('debug');
    expect(parsed.message).toBe('msg');
    expect(parsed.meta).toEqual([{ key: 'value' }]);
    expect(parsed.timestamp).toBeDefined();
  });

  it('should not include meta in JSON when no extra args', async () => {
    process.env.PI_LOG_LEVEL = 'info';
    process.env.PI_LOG_FORMAT = 'json';
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stderr } = captureWrites();
    logger.info('simple');

    const parsed = JSON.parse(writtenText(stderr));
    expect(parsed.meta).toBeUndefined();
  });

  it('should map fatal to an error level entry', async () => {
    process.env.PI_LOG_LEVEL = 'fatal';
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stderr } = captureWrites();
    logger.fatal('fatal error');

    expect(writtenText(stderr)).toBe('[FATAL] fatal error\n');
  });

  it('should handle error level correctly', async () => {
    process.env.PI_LOG_LEVEL = 'error';
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stderr } = captureWrites();
    logger.error('error msg');

    expect(writtenText(stderr)).toBe('[ERROR] error msg\n');
  });

  it('should handle trace level correctly', async () => {
    process.env.PI_LOG_LEVEL = 'trace';
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stderr } = captureWrites();
    logger.trace('trace msg');

    expect(writtenText(stderr)).toBe('[TRACE] trace msg\n');
  });

  it('should never write to stdout', async () => {
    process.env.PI_LOG_LEVEL = 'info';
    vi.resetModules();
    const { logger } = await import('../logger.js');

    const { stdout } = captureWrites();
    logger.info('stdout must stay clean');

    expect(stdout).not.toHaveBeenCalled();
  });
});
