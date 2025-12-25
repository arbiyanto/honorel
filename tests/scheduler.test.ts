import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { schedule, startScheduler, stopScheduler, getScheduledTasks } from '../src/scheduler';

describe('Task Scheduler', () => {
    afterEach(() => {
        stopScheduler();
    });

    test('schedule adds task to registry', () => {
        const initialCount = getScheduledTasks().length;

        schedule('test-task', '* * * * *', async () => { });

        expect(getScheduledTasks().length).toBe(initialCount + 1);
    });

    test('getScheduledTasks returns registered tasks', () => {
        schedule('named-task', '0 * * * *', async () => { });

        const tasks = getScheduledTasks();
        const namedTask = tasks.find(t => t.name === 'named-task');

        expect(namedTask).toBeDefined();
        expect(namedTask?.cronExpression).toBe('0 * * * *');
    });

    test('startScheduler and stopScheduler control scheduler state', () => {
        startScheduler();
        // Should not throw
        stopScheduler();
    });
});
