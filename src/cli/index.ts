/**
 * Honorel CLI Core
 * Main entry point for CLI commands
 */
import { Command } from './Command';

export class CLI {
    private commands: Map<string, Command> = new Map();

    /**
     * Register a command
     */
    register(command: Command): void {
        this.commands.set(command.name, command);
    }

    /**
     * Register multiple commands
     */
    registerMany(commands: Command[]): void {
        for (const command of commands) {
            this.register(command);
        }
    }

    /**
     * Parse command line arguments
     */
    parse(argv: string[]): { command: string; args: string[]; options: Record<string, string | boolean> } {
        const [command, ...rest] = argv;
        const args: string[] = [];
        const options: Record<string, string | boolean> = {};

        for (let i = 0; i < rest.length; i++) {
            const arg = rest[i];
            
            if (arg.startsWith('--')) {
                const [key, value] = arg.slice(2).split('=');
                if (value !== undefined) {
                    options[key] = value;
                } else if (rest[i + 1] && !rest[i + 1].startsWith('-')) {
                    options[key] = rest[++i];
                } else {
                    options[key] = true;
                }
            } else if (arg.startsWith('-')) {
                const key = arg.slice(1);
                options[key] = true;
            } else {
                args.push(arg);
            }
        }

        return { command, args, options };
    }

    /**
     * Run CLI with arguments
     */
    async run(argv: string[]): Promise<void> {
        if (argv.length === 0 || argv[0] === 'list') {
            this.showHelp();
            return;
        }

        const { command: commandName, args, options } = this.parse(argv);
        const command = this.commands.get(commandName);

        if (!command) {
            console.log(`\x1b[31mCommand not found: ${commandName}\x1b[0m`);
            console.log('Run "bun hon list" to see available commands.');
            process.exit(1);
        }

        try {
            await command.handle(args, options);
        } catch (error: any) {
            console.log(`\x1b[31mError: ${error.message}\x1b[0m`);
            process.exit(1);
        }
    }

    /**
     * Show help/list of commands
     */
    showHelp(): void {
        console.log('\n\x1b[32mHonorel CLI\x1b[0m');
        console.log('============\n');
        console.log('Usage: bun hon <command> [arguments] [options]\n');
        console.log('Available commands:\n');

        // Group commands by prefix
        const groups: Map<string, Command[]> = new Map();
        
        for (const command of this.commands.values()) {
            const prefix = command.name.includes(':') 
                ? command.name.split(':')[0] 
                : 'general';
            
            if (!groups.has(prefix)) {
                groups.set(prefix, []);
            }
            groups.get(prefix)!.push(command);
        }

        // Sort and display
        const sortedGroups = Array.from(groups.entries()).sort((a, b) => 
            a[0] === 'general' ? -1 : b[0] === 'general' ? 1 : a[0].localeCompare(b[0])
        );

        for (const [group, commands] of sortedGroups) {
            if (group !== 'general') {
                console.log(`  \x1b[33m${group}\x1b[0m`);
            }
            
            for (const cmd of commands.sort((a, b) => a.name.localeCompare(b.name))) {
                const padding = 30 - cmd.name.length;
                console.log(`    ${cmd.name}${' '.repeat(padding)}${cmd.description}`);
            }
        }
        
        console.log('');
    }
}

// Singleton instance
export const cli = new CLI();

// Export base Command class
export { Command } from './Command';
