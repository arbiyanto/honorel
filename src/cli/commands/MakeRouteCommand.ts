import { Command } from '../Command';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Create a new Route file
 * 
 * Usage: bun hon make:route users
 */
export class MakeRouteCommand extends Command {
    signature = 'make:route {name}';
    description = 'Create a new route file';

    async handle(args: string[]): Promise<void> {
        const name = args[0];
        
        if (!name) {
            this.error('Please provide a route name.');
            this.line('Usage: bun hon make:route users');
            return;
        }

        const routeName = this.toKebabCase(name);
        const modelName = this.toPascalCase(name.replace(/s$/, '')); // users -> User
        const serviceName = `${modelName}Service`;
        const fileName = `${routeName}.ts`;
        const targetDir = path.join(process.cwd(), 'src', 'routes');
        const targetPath = path.join(targetDir, fileName);

        // Check if file exists
        if (fs.existsSync(targetPath)) {
            this.error(`Route already exists: ${targetPath}`);
            return;
        }

        // Ensure directory exists
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        // Generate content
        const content = `import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { ${serviceName} } from '../services/${serviceName}';
import { Errors } from 'honorel';

const app = new Hono();
const ${serviceName.charAt(0).toLowerCase() + serviceName.slice(1)} = new ${serviceName}();

// ============================================
// Validation Schemas
// ============================================

const create${modelName}Schema = z.object({
    // Add your validation fields here
    name: z.string().min(1),
});

const update${modelName}Schema = create${modelName}Schema.partial();

// ============================================
// Routes
// ============================================

/**
 * GET /${routeName} - List all
 */
app.get('/', async (c) => {
    const items = await ${serviceName.charAt(0).toLowerCase() + serviceName.slice(1)}.getAll();
    return c.json(items);
});

/**
 * GET /${routeName}/:id - Get by ID
 */
app.get('/:id', async (c) => {
    const { id } = c.req.param();
    const item = await ${serviceName.charAt(0).toLowerCase() + serviceName.slice(1)}.getById(id);
    
    if (!item) throw Errors.notFound('${modelName}');
    
    return c.json(item);
});

/**
 * POST /${routeName} - Create
 */
app.post('/', zValidator('json', create${modelName}Schema), async (c) => {
    const data = c.req.valid('json');
    const item = await ${serviceName.charAt(0).toLowerCase() + serviceName.slice(1)}.create(data);
    return c.json(item, 201);
});

/**
 * PATCH /${routeName}/:id - Update
 */
app.patch('/:id', zValidator('json', update${modelName}Schema), async (c) => {
    const { id } = c.req.param();
    const data = c.req.valid('json');
    
    const existing = await ${serviceName.charAt(0).toLowerCase() + serviceName.slice(1)}.getById(id);
    if (!existing) throw Errors.notFound('${modelName}');
    
    const item = await ${serviceName.charAt(0).toLowerCase() + serviceName.slice(1)}.update(id, data);
    return c.json(item);
});

/**
 * DELETE /${routeName}/:id - Delete
 */
app.delete('/:id', async (c) => {
    const { id } = c.req.param();
    
    const existing = await ${serviceName.charAt(0).toLowerCase() + serviceName.slice(1)}.getById(id);
    if (!existing) throw Errors.notFound('${modelName}');
    
    await ${serviceName.charAt(0).toLowerCase() + serviceName.slice(1)}.delete(id);
    return c.json({ success: true });
});

export default app;
`;

        fs.writeFileSync(targetPath, content);
        this.info(`Route created: src/routes/${fileName}`);
        this.line(`\nDon't forget to register this route in your main app:`);
        this.line(`  app.route('/api/${routeName}', ${routeName}Routes);`);
    }
}
