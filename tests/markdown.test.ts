import { describe, expect, test } from 'bun:test';
import { markdown } from '../src/mail/markdown';

describe('markdown helper', () => {
    test('escapes HTML in interpolated data', () => {
        const result = markdown('Hello {{name}}', { name: '<script>alert(1)</script>' });

        expect(result).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
        expect(result).not.toContain('<script>');
    });

    test('does not process markdown syntax from interpolated data', () => {
        const payload = '**[click](javascript:alert(1))**';
        const result = markdown('Hello {{name}}', { name: payload });

        expect(result).toContain(payload);
        expect(result).not.toContain('<a href="javascript:alert(1)">');
        expect(result).not.toContain('<strong>');
    });
  
});

describe('Markdown Link Security', () => {
    test('blocks javascript: protocol URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml("[click me](javascript:alert('xss'))");
        
        // Should NOT contain href with javascript:
        expect(result).not.toContain('javascript:');
        // Should only contain the text
        expect(result).toContain('click me');
    });

    test('blocks javascript: protocol with uppercase', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml("[click me](JavaScript:alert('xss'))");
        
        expect(result).not.toContain('JavaScript:');
        expect(result).toContain('click me');
    });

    test('blocks javascript: protocol with spaces', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml("[click me](  javascript:alert('xss'))");
        
        expect(result).not.toContain('javascript:');
        expect(result).toContain('click me');
    });

    test('blocks data: protocol URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[click](data:text/html,<script>alert(1)</script>)');
        
        expect(result).not.toContain('data:');
        expect(result).toContain('click');
    });

    test('blocks vbscript: protocol URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[click](vbscript:msgbox(1))');
        
        expect(result).not.toContain('vbscript:');
        expect(result).toContain('click');
    });

    test('allows http: protocol URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[example](http://example.com)');
        
        expect(result).toContain('href="http://example.com"');
    });

    test('allows https: protocol URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[example](https://example.com)');
        
        expect(result).toContain('href="https://example.com"');
    });

    test('allows mailto: protocol URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[email](mailto:user@example.com)');
        
        expect(result).toContain('href="mailto:user@example.com"');
    });

    test('allows tel: protocol URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[call](tel:+1234567890)');
        
        expect(result).toContain('href="tel:+1234567890"');
    });

    test('allows relative URLs starting with /', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[page](/about)');
        
        expect(result).toContain('href="/about"');
    });

    test('allows relative URLs starting with #', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[section](#section)');
        
        expect(result).toContain('href="#section"');
    });

    test('allows relative URLs without protocol', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[page](about.html)');
        
        expect(result).toContain('href="about.html"');
    });

    test('blocks URLs with dangerous-looking relative paths', () => {
        const md = new Markdown({ styled: false });
        // URL starting with a special character that might be crafted to exploit
        const result = md.toHtml('[click]( javascript:alert(1))');
        
        // Should be blocked because after trimming, it starts with 'javascript:'
        expect(result).not.toContain('javascript:');
    });

    test('escapes quotes in URLs to prevent attribute breakout', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[test](https://example.com?q="test")');
        
        // Double quotes should be escaped
        expect(result).toContain('&quot;');
        expect(result).not.toContain('?q="test"');
    });

    test('escapes single quotes in URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml("[test](https://example.com?q='test')");
        
        // Single quotes should be escaped
        expect(result).toContain('&#x27;');
    });

    test('escapes angle brackets in URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[test](https://example.com?q=<script>)');
        
        // Angle brackets should be escaped (first by escapeHtml, then ampersand by escapeHtmlAttribute)
        // The result is double-escaped which is safe
        expect(result).not.toContain('?q=<script>');
        expect(result).not.toContain('<script>');
    });

    test('escapes ampersands in URLs', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[test](https://example.com?a=1&b=2)');
        
        // Ampersands should be escaped
        expect(result).toContain('&amp;');
    });
});

describe('Markdown Basic Functionality', () => {
    test('converts markdown links to HTML', () => {
        const md = new Markdown({ styled: false });
        const result = md.toHtml('[Click here](https://example.com)');
        
        expect(result).toContain('<a href="https://example.com"');
        expect(result).toContain('>Click here</a>');
    });

    test('applies baseUrl to relative links', () => {
        const md = new Markdown({ styled: false, baseUrl: 'https://base.com' });
        const result = md.toHtml('[page](/path)');
        
        expect(result).toContain('href="https://base.com/path"');
    });

    test('does not apply baseUrl to absolute URLs', () => {
        const md = new Markdown({ styled: false, baseUrl: 'https://base.com' });
        const result = md.toHtml('[page](https://other.com/path)');
        
        expect(result).toContain('href="https://other.com/path"');
    });
});
