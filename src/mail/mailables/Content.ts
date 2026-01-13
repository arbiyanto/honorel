/**
 * Content - Email body configuration
 * Defines HTML, text, or template content for a mail message
 */

export interface ContentOptions {
    /** Raw HTML content */
    html?: string;
    /** Plain text content */
    text?: string;
    /** Template name/path (for future template engine support) */
    view?: string;
    /** Data to pass to template */
    with?: Record<string, any>;
}

export class Content {
    public readonly html?: string;
    public readonly text?: string;
    public readonly view?: string;
    public readonly data: Record<string, any>;

    constructor(options: ContentOptions) {
        this.html = options.html;
        this.text = options.text;
        this.view = options.view;
        this.data = options.with || {};
    }

    /**
     * Create content with raw HTML
     */
    static html(html: string, data?: Record<string, any>): Content {
        return new Content({ html, with: data });
    }

    /**
     * Create content with plain text
     */
    static text(text: string): Content {
        return new Content({ text });
    }

    /**
     * Create content with both HTML and text
     */
    static htmlAndText(html: string, text: string): Content {
        return new Content({ html, text });
    }

    /**
     * Create content from a view/template
     */
    static view(view: string, data?: Record<string, any>): Content {
        return new Content({ view, with: data });
    }

    /**
     * Create content from markdown
     * Markdown will be converted to HTML when rendered
     */
    static markdown(markdownContent: string, data?: Record<string, any>): Content {
        // Lazy import to avoid circular dependency
        const { markdown } = require('../markdown');
        const html = markdown(markdownContent, data);
        
        // First interpolate the markdown content with data
        let interpolatedMarkdown = markdownContent;
        if (data) {
            interpolatedMarkdown = interpolatedMarkdown.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (_, path: string) => {
                const keys = path.split('.');
                let value: any = data;
                for (const key of keys) {
                    if (value == null) return '';
                    value = value[key];
                }
                return value != null ? String(value) : '';
            });
        }
        
        // Create plain text version by stripping markdown from interpolated content
        const text = interpolatedMarkdown
            .replace(/\*\*(.+?)\*\*/g, '$1')  // Remove bold
            .replace(/__(.+?)__/g, '$1')
            .replace(/\*(.+?)\*/g, '$1')       // Remove italic
            .replace(/_(.+?)_/g, '$1')
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')  // Replace links with text
            .replace(/^#+\s+/gm, '')           // Remove headings markers
            .replace(/^[-*]\s+/gm, '• ')       // Convert list markers
            .replace(/^\d+\.\s+/gm, '')        // Remove numbered list markers
            .replace(/`([^`]+)`/g, '$1')       // Remove inline code
            .replace(/^>\s+/gm, '');           // Remove blockquote markers
        
        return new Content({ html, text, with: data });
    }

    /**
     * Check if content has any body
     */
    hasContent(): boolean {
        return !!(this.html || this.text || this.view);
    }

    /**
     * Render content with simple string interpolation
     * Supports {{variable}} syntax
     */
    render(additionalData?: Record<string, any>): { html?: string; text?: string } {
        const mergedData = { ...this.data, ...additionalData };
        
        const interpolate = (template: string | undefined): string | undefined => {
            if (!template) return undefined;
            
            return template.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (_, path: string) => {
                const keys = path.split('.');
                let value: any = mergedData;
                
                for (const key of keys) {
                    if (value == null) return '';
                    value = value[key];
                }
                
                return value != null ? String(value) : '';
            });
        };

        return {
            html: interpolate(this.html),
            text: interpolate(this.text),
        };
    }
}
