import { describe, test, expect } from 'bun:test';
import { Content } from '../src/mail/mailables/Content';

describe('Content.markdown()', () => {
    test('interpolates data in both HTML and text versions', () => {
        const markdownContent = 'Hello **{{name}}**, welcome to {{service}}!';
        const data = { name: 'John', service: 'Honorel' };
        
        const content = Content.markdown(markdownContent, data);
        const rendered = content.render();
        
        // HTML should have interpolated data (and markdown converted to HTML)
        expect(rendered.html).toContain('John');
        expect(rendered.html).toContain('Honorel');
        expect(rendered.html).not.toContain('{{name}}');
        expect(rendered.html).not.toContain('{{service}}');
        expect(rendered.html).toContain('<strong>');
        
        // Text should have interpolated data (and markdown stripped)
        expect(rendered.text).toContain('John');
        expect(rendered.text).toContain('Honorel');
        expect(rendered.text).not.toContain('{{name}}');
        expect(rendered.text).not.toContain('{{service}}');
        expect(rendered.text).not.toContain('**'); // markdown should be stripped
    });

    test('handles nested data in both HTML and text versions', () => {
        const markdownContent = 'User: {{user.name}}, Email: {{user.email}}';
        const data = { user: { name: 'Alice', email: 'alice@example.com' } };
        
        const content = Content.markdown(markdownContent, data);
        const rendered = content.render();
        
        // HTML should have interpolated nested data
        expect(rendered.html).toContain('Alice');
        expect(rendered.html).toContain('alice@example.com');
        expect(rendered.html).not.toContain('{{user.name}}');
        expect(rendered.html).not.toContain('{{user.email}}');
        
        // Text should have interpolated nested data
        expect(rendered.text).toContain('Alice');
        expect(rendered.text).toContain('alice@example.com');
        expect(rendered.text).not.toContain('{{user.name}}');
        expect(rendered.text).not.toContain('{{user.email}}');
    });

    test('handles markdown with links and interpolation', () => {
        const markdownContent = 'Click [here]({{url}}) to visit {{siteName}}!';
        const data = { url: 'https://example.com', siteName: 'Example Site' };
        
        const content = Content.markdown(markdownContent, data);
        const rendered = content.render();
        
        // HTML should have link with interpolated URL
        expect(rendered.html).toContain('https://example.com');
        expect(rendered.html).toContain('Example Site');
        expect(rendered.html).toContain('<a href=');
        
        // Text should have link text without URL (markdown stripped)
        expect(rendered.text).toContain('here');
        expect(rendered.text).toContain('Example Site');
        expect(rendered.text).not.toContain('{{url}}');
        expect(rendered.text).not.toContain('{{siteName}}');
        expect(rendered.text).not.toContain('[');
        expect(rendered.text).not.toContain(']');
    });

    test('handles markdown without data interpolation', () => {
        const markdownContent = 'Hello **World**!';
        
        const content = Content.markdown(markdownContent);
        const rendered = content.render();
        
        // HTML should have markdown converted
        expect(rendered.html).toContain('<strong>World</strong>');
        
        // Text should have markdown stripped
        expect(rendered.text).toContain('Hello World!');
        expect(rendered.text).not.toContain('**');
    });

    test('handles empty or missing template variables', () => {
        const markdownContent = 'Hello {{name}}, your score is {{score}}';
        const data = { name: 'Bob' }; // score is missing
        
        const content = Content.markdown(markdownContent, data);
        const rendered = content.render();
        
        // Both should handle missing variables gracefully
        expect(rendered.html).toContain('Bob');
        expect(rendered.html).toContain('your score is'); // missing variable becomes empty string
        expect(rendered.text).toContain('Bob');
        expect(rendered.text).toContain('your score is');
    });

    test('does not double interpolate when render is called', () => {
        const markdownContent = 'Welcome {{name}}!';
        const data = { name: 'Charlie' };
        
        const content = Content.markdown(markdownContent, data);
        
        // First render
        const rendered1 = content.render();
        expect(rendered1.html).toContain('Charlie');
        expect(rendered1.text).toContain('Charlie');
        
        // Second render should produce the same result (no double interpolation)
        const rendered2 = content.render();
        expect(rendered2.html).toBe(rendered1.html);
        expect(rendered2.text).toBe(rendered1.text);
    });

    test('handles complex markdown with multiple features', () => {
        const markdownContent = `# Welcome {{name}}!

**Important:** Your account has been created.

- Email: {{email}}
- Status: *Active*
- Dashboard: [Click here]({{dashboardUrl}})

> Thank you for joining us!`;

        const data = {
            name: 'Dave',
            email: 'dave@example.com',
            dashboardUrl: 'https://dashboard.example.com'
        };
        
        const content = Content.markdown(markdownContent, data);
        const rendered = content.render();
        
        // HTML should have all data interpolated and markdown converted
        expect(rendered.html).toContain('Dave');
        expect(rendered.html).toContain('dave@example.com');
        expect(rendered.html).toContain('https://dashboard.example.com');
        expect(rendered.html).toContain('<h1>');
        expect(rendered.html).toContain('<strong>');
        expect(rendered.html).toContain('<li>');
        expect(rendered.html).toContain('<a href=');
        
        // Text should have all data interpolated and markdown stripped
        expect(rendered.text).toContain('Dave');
        expect(rendered.text).toContain('dave@example.com');
        expect(rendered.text).toContain('Click here');
        expect(rendered.text).not.toContain('{{name}}');
        expect(rendered.text).not.toContain('{{email}}');
        expect(rendered.text).not.toContain('{{dashboardUrl}}');
        expect(rendered.text).not.toContain('#');
        expect(rendered.text).not.toContain('**');
        expect(rendered.text).not.toContain('[');
        expect(rendered.text).toContain('•'); // list markers should be converted
    });
});
