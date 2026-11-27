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
  });

  it('should create logger with no prefix', () => {
    const { stdout, stderr } = captureWrites();
    const l = createLogger();

    l.log('test log');
    expect(writtenText(stdout)).toBe('test log\n');

    l.error('test error');
    l.warn('test warn');
    l.info('test info');
    l.debug('test debug');
    l.stderr('test stderr');

    expect(writtenText(stderr)).toBe(
      'test error\ntest warn\ntest info\ntest debug\ntest stderr\n',
    );
  });

  it('should create logger with prefix', () => {
    const { stdout, stderr } = captureWrites();
    const l = createLogger('MyTag');

    l.log('msg');
    expect(writtenText(stdout)).toBe('[MyTag] msg\n');

    l.error('err');
    l.warn('warn');
    l.info('info');
    l.debug('debug');

    expect(writtenText(stderr)).toBe('[MyTag] err\n[MyTag] warn\n[MyTag] info\n[MyTag] debug\n');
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
    expect(writtenText(stderr)).toBe('[Channel] info stays on stderr\n[Channel] debug stays on stderr\n');
  });

  it('formats non-string arguments', () => {
    const { stderr } = captureWrites();
    const l = createLogger();

    l.error('failed', { code: 42 });

    expect(writtenText(stderr)).toContain('failed');
    expect(writtenText(stderr)).toContain('42');
  });
});
