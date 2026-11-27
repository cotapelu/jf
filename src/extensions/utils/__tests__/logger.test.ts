import { describe, it, expect, vi, afterEach } from 'vitest';
import { createLogger, logger } from '../logger.js';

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

describe('createLogger', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('should create logger with no prefix', () => {
    const { stdout, stderr } = captureWrites();
    const l = createLogger();

    l.log('test log');
    expect(writtenText(stdout)).toBe('test log\n');

    l.error('test error');
    l.warn('test warn');
    l.stderr('test stderr');

    expect(writtenText(stderr)).toBe(
      '[ERROR] test error\n[WARN] test warn\ntest stderr\n',
    );
  });

  it('should create logger with prefix', () => {
    const { stdout, stderr } = captureWrites();
    const l = createLogger('MyTag');

    l.log('msg');
    expect(writtenText(stdout)).toBe('[MyTag] msg\n');

    l.error('err');
    l.warn('warn');

    expect(writtenText(stderr)).toBe('[MyTag] [ERROR] err\n[MyTag] [WARN] warn\n');
  });

  it('default logger should work', () => {
    const { stdout } = captureWrites();
    logger.log('default log');
    expect(writtenText(stdout)).toBe('default log\n');
  });

  it('keeps diagnostics off stdout', () => {
    const { stdout, stderr } = captureWrites();
    const l = createLogger('Channel');

    l.info('info stays on stderr');
    l.debug('debug stays on stderr');

    expect(stdout).not.toHaveBeenCalled();
    expect(stderr).not.toHaveBeenCalled();
  });

  it('shows low levels when PI_LOG_LEVEL enables them', () => {
    vi.stubEnv('PI_LOG_LEVEL', 'debug');
    const { stdout, stderr } = captureWrites();
    const l = createLogger('Channel');

    l.info('info stays on stderr');
    l.debug('debug stays on stderr');

    expect(stdout).not.toHaveBeenCalled();
    expect(writtenText(stderr)).toBe(
      '[Channel] [INFO] info stays on stderr\n[Channel] [DEBUG] debug stays on stderr\n',
    );
  });

  it('formats non-string arguments', () => {
    const { stderr } = captureWrites();
    const l = createLogger();

    l.error('failed', { code: 42 });

    expect(writtenText(stderr)).toContain('failed');
    expect(writtenText(stderr)).toContain('42');
  });
});
