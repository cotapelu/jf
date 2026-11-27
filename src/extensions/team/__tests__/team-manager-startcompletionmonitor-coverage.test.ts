import { AgentTeam, startCompletionMonitor } from '../team-manager.js';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createMockRuntime } from './test-utils.js';

describe('startCompletionMonitor coverage', () => {
  let team: AgentTeam;

  beforeEach(() => {
    vi.useFakeTimers();
    team = new AgentTeam();
    team.id = 'test';
    // Register a runtime to avoid some undefined errors
    const rt = createMockRuntime();
    rt.session.sessionId = 'agent-1';
    team.registerRuntime(rt, 'agent-1');
    team.initialize(['task1']);
  });

  afterEach(async () => {
    await team.dispose();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should log error when getTeamStatus rejects', async () => {
    const writeSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    // Mock getTeamStatus to reject
    vi.spyOn(team, 'getTeamStatus').mockRejectedValue(new Error('status fail'));

    startCompletionMonitor(team);

    // Advance timers to trigger interval callback
    await vi.advanceTimersByTimeAsync(1000);

    expect(writeSpy).toHaveBeenCalledWith(expect.stringContaining('Status error'));

    writeSpy.mockRestore();
  });

  it('should log error when withLock rejects', async () => {
    const writeSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    // Mock acquireLock to reject (withLock will reject)
    vi.spyOn(team as any, 'acquireLock').mockRejectedValue(new Error('lock fail'));

    startCompletionMonitor(team);

    await vi.advanceTimersByTimeAsync(1000);

    expect(writeSpy).toHaveBeenCalledWith(expect.stringContaining('Reclaim error'));

    writeSpy.mockRestore();
  });
});
