import { spawn } from 'child_process';
import { createInterface } from 'readline';

const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const RED = '\x1b[31m';
const BLUE = '\x1b[34m';
const RESET = '\x1b[0m';

const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
});

function ask(question: string): Promise<string> {
    return new Promise((resolve) => {
        rl.question(`${GREEN}?${RESET} ${question}: `, (answer) => {
            resolve(answer.trim());
        });
    });
}

function runCommand(command: string, args: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
        console.log(`${YELLOW}> ${command} ${args.join(' ')}${RESET}`);
        const child = spawn(command, args, { stdio: 'inherit' });
        child.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`Command failed with code ${code}`));
        });
    });
}

function printHeader() {
    console.clear();
    console.log(`${BLUE}╔════════════════════════════════════════╗${RESET}`);
    console.log(`${BLUE}║       Honorel Driver Setup             ║${RESET}`);
    console.log(`${BLUE}╚════════════════════════════════════════╝${RESET}`);
    console.log('Follow the prompts to set up drivers for each module.\n');
}

async function checkBrew() {
    try {
        await runCommand('which', ['brew']);
        return true;
    } catch {
        console.log(`${YELLOW}Homebrew not found. Some external programs won't be installed automatically.${RESET}`);
        return false;
    }
}

// Installation Actions
async function installMailhog(hasBrew: boolean) {
    if (hasBrew) {
        try {
            await runCommand('brew', ['install', 'mailhog']);
            console.log(`${GREEN}✔ Mailhog installed.${RESET}`);
            console.log(`${YELLOW}Info: Run 'mailhog' to start (Web: http://localhost:8025, SMTP: 1025)${RESET}`);
        } catch (e) { console.error(`${RED}Failed to install mailhog.${RESET}`); }
    }
    await runCommand('bun', ['add', 'nodemailer', '--optional']);
    await runCommand('bun', ['add', '-d', '@types/nodemailer']);
}

async function installAwsSes() {
    await runCommand('bun', ['add', '@aws-sdk/client-ses', '@aws-sdk/credential-provider-node', '--optional']);
}

async function installLogDriver() {
    console.log(`${GREEN}Using Log driver (default). No extra dependencies needed.${RESET}`);
}

async function installRedis(hasBrew: boolean) {
    if (hasBrew) {
        try {
            await runCommand('brew', ['install', 'redis']);
            console.log(`${GREEN}✔ Redis installed.${RESET}`);
            console.log(`${YELLOW}Info: Run 'brew services start redis' or 'redis-server'${RESET}`);
        } catch (e) { console.error(`${RED}Failed to install redis.${RESET}`); }
    }
    await runCommand('bun', ['add', '@upstash/redis', '--optional']);
}

async function installMemory() {
    console.log(`${GREEN}Using Memory driver (default). No extra dependencies needed.${RESET}`);
}

async function installMinio(hasBrew: boolean) {
    if (hasBrew) {
        try {
            await runCommand('brew', ['install', 'minio']);
            console.log(`${GREEN}✔ MinIO installed.${RESET}`);
            console.log(`${YELLOW}Info: Run 'minio server ./data'${RESET}`);
        } catch (e) { console.error(`${RED}Failed to install minio.${RESET}`); }
    }
    await runCommand('bun', ['add', '@aws-sdk/client-s3', '--optional']);
}

async function installLocal() {
    console.log(`${GREEN}Using Local driver (default). No extra dependencies needed.${RESET}`);
}

// Module Configuration
const modules = [
    {
        name: 'Mail',
        drivers: [
            { id: '1', name: 'Mailhog (SMTP) + Nodemailer', action: installMailhog },
            { id: '2', name: 'AWS SES', action: installAwsSes },
            { id: '3', name: 'Log (Default)', action: installLogDriver },
        ]
    },
    {
        name: 'Cache / Queue',
        drivers: [
            { id: '1', name: 'Redis (Native/Upstash)', action: installRedis },
            { id: '2', name: 'Memory (Default)', action: installMemory },
        ]
    },
    {
        name: 'Storage',
        drivers: [
            { id: '1', name: 'MinIO (S3 Compatible)', action: installMinio },
            { id: '2', name: 'Local (Default)', action: installLocal },
        ]
    }
];

async function main() {
    printHeader();
    const hasBrew = await checkBrew();
    const selections: Array<() => Promise<void>> = [];

    // Prompt Loop
    for (const mod of modules) {
        console.log(`\n${BLUE}--- ${mod.name} Module ---${RESET}`);
        mod.drivers.forEach(d => {
            console.log(`[${d.id}] ${d.name}`);
        });
        console.log(`[s] Skip`);

        const answer = await ask(`Select driver for ${mod.name}`);
        const selected = mod.drivers.find(d => d.id === answer.trim());

        if (selected) {
            selections.push(() => selected.action(hasBrew));
            console.log(`${GREEN}Selected: ${selected.name}${RESET}`);
        } else {
            console.log(`${YELLOW}Skipped ${mod.name} setup.${RESET}`);
        }
    }

    if (selections.length === 0) {
        console.log(`\n${YELLOW}No drivers selected. Exiting.${RESET}`);
        rl.close();
        return;
    }

    console.log(`\n${BLUE}--- Installing Selected Drivers ---${RESET}`);
    for (const action of selections) {
        await action();
    }

    console.log(`\n${GREEN}Setup complete!${RESET}`);
    rl.close();
}

main().catch(console.error);
