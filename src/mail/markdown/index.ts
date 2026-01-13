/**
 * Markdown - Simple markdown to HTML converter for emails
 * Supports basic markdown syntax commonly used in emails
 */

export interface MarkdownOptions {
    /** Whether to add default email-safe styles */
    styled?: boolean;
    /** Base URL for relative links */
    baseUrl?: string;
}

const escapeHtmlEntities = (text: string): string => {
    const escapes: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    };
    return text.replace(/[&<>"']/g, char => escapes[char]);
};

/**
 * Simple markdown to HTML parser for email content
 * Supports: headings, bold, italic, links, lists, code, blockquotes
 */
export class Markdown {
    private options: MarkdownOptions;

    constructor(options: MarkdownOptions = {}) {
        this.options = { styled: true, ...options };
    }

    /**
     * Convert markdown to HTML
     */
    toHtml(markdown: string): string {
        let html = markdown;

        // Escape HTML entities first
        html = this.escapeHtml(html);

        // Process markdown
        html = this.processHeadings(html);
        html = this.processBold(html);
        html = this.processItalic(html);
        html = this.processLinks(html);
        html = this.processLists(html);
        html = this.processCode(html);
        html = this.processBlockquotes(html);
        html = this.processParagraphs(html);
        html = this.processLineBreaks(html);

        if (this.options.styled) {
            html = this.wrapWithStyles(html);
        }

        return html;
    }

    private escapeHtml(text: string): string {
        return escapeHtmlEntities(text);
    }

    private processHeadings(html: string): string {
        // H1 - H6
        html = html.replace(/^#{6}\s+(.+)$/gm, '<h6>$1</h6>');
        html = html.replace(/^#{5}\s+(.+)$/gm, '<h5>$1</h5>');
        html = html.replace(/^#{4}\s+(.+)$/gm, '<h4>$1</h4>');
        html = html.replace(/^#{3}\s+(.+)$/gm, '<h3>$1</h3>');
        html = html.replace(/^#{2}\s+(.+)$/gm, '<h2>$1</h2>');
        html = html.replace(/^#\s+(.+)$/gm, '<h1>$1</h1>');
        return html;
    }

    private processBold(html: string): string {
        // **text** or __text__
        html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');
        return html;
    }

    private processItalic(html: string): string {
        // *text* or _text_
        html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
        html = html.replace(/_([^_]+)_/g, '<em>$1</em>');
        return html;
    }

    private processLinks(html: string): string {
        // [text](url)
        return html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
            // Validate URL has a safe protocol
            if (!this.isSafeUrl(url)) {
                // Return just the text without the link for unsafe URLs
                return text;
            }
            
            const href = this.options.baseUrl && !url.startsWith('http') 
                ? `${this.options.baseUrl}${url}` 
                : url;
            
            // Escape URL for safe use in HTML attributes
            const safeHref = this.escapeHtmlAttribute(href);
            return `<a href="${safeHref}" style="color: #14b8a6; text-decoration: none;">${text}</a>`;
        });
    }

    /**
     * Check if a URL has a safe protocol (http, https, mailto, tel, or relative URL)
     */
    private isSafeUrl(url: string): boolean {
        const trimmedUrl = url.trim().toLowerCase();
        
        // Allow safe protocols explicitly
        const safeProtocols = ['http:', 'https:', 'mailto:', 'tel:'];
        if (safeProtocols.some(protocol => trimmedUrl.startsWith(protocol))) {
            return true;
        }
        
        // Allow relative URLs (starting with / or #, or path-like without protocol)
        // Must start with a safe character: letter, digit, /, #, or .
        if (/^[a-z0-9\/#.]/.test(trimmedUrl) && !trimmedUrl.includes(':')) {
            return true;
        }
        
        return false;
    }

    /**
     * Escape string for safe use in HTML attributes
     */
    private escapeHtmlAttribute(value: string): string {
        return value
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#x27;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    private processLists(html: string): string {
        // Unordered lists (- item)
        const ulRegex = /^(\s*)[-*]\s+(.+)$/gm;
        html = html.replace(ulRegex, '$1<li>$2</li>');
        
        // Wrap consecutive <li> in <ul>
        html = html.replace(/(<li>.*<\/li>\n?)+/g, match => `<ul>${match}</ul>`);
        
        // Ordered lists (1. item)
        const olRegex = /^(\s*)\d+\.\s+(.+)$/gm;
        html = html.replace(olRegex, '$1<li>$2</li>');
        
        return html;
    }

    private processCode(html: string): string {
        // Inline code `code`
        html = html.replace(/`([^`]+)`/g, 
            '<code style="background: #f4f4f5; padding: 2px 6px; border-radius: 4px; font-family: monospace;">$1</code>');
        return html;
    }

    private processBlockquotes(html: string): string {
        // > quote
        return html.replace(/^&gt;\s+(.+)$/gm, 
            '<blockquote style="border-left: 4px solid #14b8a6; padding-left: 16px; margin: 16px 0; color: #52525b;">$1</blockquote>');
    }

    private processParagraphs(html: string): string {
        // Double newlines become paragraphs
        const paragraphs = html.split(/\n\n+/);
        return paragraphs
            .map(p => {
                p = p.trim();
                // Don't wrap block elements
                if (p.startsWith('<h') || p.startsWith('<ul') || p.startsWith('<ol') || 
                    p.startsWith('<blockquote') || p.startsWith('<li')) {
                    return p;
                }
                return p ? `<p>${p}</p>` : '';
            })
            .join('\n');
    }

    private processLineBreaks(html: string): string {
        // Single newlines within paragraphs become <br>
        return html.replace(/([^>])\n([^<])/g, '$1<br>\n$2');
    }

    private wrapWithStyles(html: string): string {
        return `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #18181b; line-height: 1.6;">${html}</div>`;
    }

    /**
     * Static helper to quickly convert markdown
     */
    static render(markdown: string, options?: MarkdownOptions): string {
        return new Markdown(options).toHtml(markdown);
    }
}

/**
 * Create markdown content for emails
 */
export function markdown(template: string, data?: Record<string, any>): string {
    const html = Markdown.render(template);

    if (!data) {
        return html;
    }

    return html.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (_, path: string) => {
        const keys = path.split('.');
        let value: any = data;
        for (const key of keys) {
            if (value == null) return '';
            value = value[key];
        }
        return value != null ? escapeHtmlEntities(String(value)) : '';
    });
}
