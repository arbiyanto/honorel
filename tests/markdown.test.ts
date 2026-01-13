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
