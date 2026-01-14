import { Command } from '../Command';

/**
 * List all available commands
 */
export class ListCommand extends Command {
    signature = 'list';
    description = 'List all available commands';

    async handle(): Promise<void> {
        // This is handled by CLI.showHelp(), but we include it for completeness
        this.line('Use "bun hon list" to see all available commands.');
    }
}
