/**
 * Renders a small Markdown subset to HTML, then drops anything outside an allowlist.
 * Raw HTML in the source is escaped, so it cannot become a tag.
 */

const ALLOWED_TAGS = new Set([
    "p", "br", "h1", "h2", "h3", "ul", "ol", "li", "a", "strong", "em", "code", "pre", "blockquote", "hr", "img",
]);

export function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function safeUrl(value) {
    const url = String(value || "").trim().replace(/[\u0000-\u001f\s]/g, "");
    if (!url) return "";
    if (/^(javascript|data|vbscript):/i.test(url)) return "";
    if (url.startsWith("//")) return "";
    if (/^(https?:|mailto:)/i.test(url)) return url;
    if (url.startsWith("#")) return url;
    if (url.startsWith("/") && !url.startsWith("//")) return url;
    if (/^[a-z0-9._~-]+(?:\/[a-z0-9._~-]+)*$/i.test(url)) return url;
    if (/^(?:\.\/|\.\.\/)[a-z0-9._~/-]+$/i.test(url)) return url;
    return "";
}

function renderInline(raw) {
    let src = String(raw).replace(/[\uE000\uE001]/g, "");
    const slots = [];
    const hold = (html) => {
        const token = `\uE000${slots.length}\uE001`;
        slots.push(html);
        return token;
    };

    src = src.replace(/`([^`\n]+)`/g, (_, code) => hold(`<code>${escapeHtml(code)}</code>`));
    src = src.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
        const safe = safeUrl(url);
        if (!safe) return escapeHtml(alt);
        return hold(`<img src="${escapeHtml(safe)}" alt="${escapeHtml(alt)}">`);
    });
    src = src.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, url) => {
        const safe = safeUrl(url);
        const label = renderInline(text);
        if (!safe) return label;
        const external = /^https?:/i.test(safe);
        const extra = external ? ' rel="noopener noreferrer" target="_blank"' : "";
        return hold(`<a href="${escapeHtml(safe)}"${extra}>${label}</a>`);
    });

    src = escapeHtml(src);
    src = src.replace(/\uE000(\d+)\uE001/g, (_, id) => slots[Number(id)] || "");
    src = src.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    src = src.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    return src;
}

function isBlockStart(line) {
    return /^(```|#{1,3}\s+|[-*]\s+|\d+\.\s+|>\s?|---\s*$|\*\*\*\s*$)/.test(line);
}

export function renderMarkdown(markdown) {
    const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
    const blocks = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];
        if (!line.trim()) {
            index += 1;
            continue;
        }

        if (line.startsWith("```")) {
            const buf = [];
            index += 1;
            while (index < lines.length && !lines[index].startsWith("```")) {
                buf.push(lines[index]);
                index += 1;
            }
            if (index < lines.length) index += 1;
            blocks.push(`<pre><code>${escapeHtml(buf.join("\n"))}</code></pre>`);
            continue;
        }

        const heading = /^(#{1,3})\s+(.+)$/.exec(line);
        if (heading) {
            const level = heading[1].length;
            blocks.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
            index += 1;
            continue;
        }

        if (/^---\s*$/.test(line) || /^\*\*\*\s*$/.test(line)) {
            blocks.push("<hr>");
            index += 1;
            continue;
        }

        if (/^>\s?/.test(line)) {
            const buf = [];
            while (index < lines.length && /^>\s?/.test(lines[index])) {
                buf.push(lines[index].replace(/^>\s?/, ""));
                index += 1;
            }
            blocks.push(`<blockquote>${renderMarkdown(buf.join("\n"))}</blockquote>`);
            continue;
        }

        if (/^[-*]\s+/.test(line)) {
            const items = [];
            while (index < lines.length && /^[-*]\s+/.test(lines[index])) {
                items.push(`<li>${renderInline(lines[index].replace(/^[-*]\s+/, ""))}</li>`);
                index += 1;
            }
            blocks.push(`<ul>${items.join("")}</ul>`);
            continue;
        }

        if (/^\d+\.\s+/.test(line)) {
            const items = [];
            while (index < lines.length && /^\d+\.\s+/.test(lines[index])) {
                items.push(`<li>${renderInline(lines[index].replace(/^\d+\.\s+/, ""))}</li>`);
                index += 1;
            }
            blocks.push(`<ol>${items.join("")}</ol>`);
            continue;
        }

        const buf = [line];
        index += 1;
        while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
            buf.push(lines[index]);
            index += 1;
        }
        blocks.push(`<p>${renderInline(buf.join(" "))}</p>`);
    }

    return sanitizeHtml(blocks.join(""));
}

export function sanitizeHtml(html) {
    return String(html).replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (match, tag, attrs) => {
        const name = tag.toLowerCase();
        if (!ALLOWED_TAGS.has(name)) return "";
        if (match.startsWith("</")) return `</${name}>`;
        if (name === "br" || name === "hr") return `<${name}>`;
        if (name === "img") {
            const src = attr(attrs, "src");
            const alt = attr(attrs, "alt");
            const safe = safeUrl(unescapeAttr(src));
            if (!safe) return "";
            return `<img src="${escapeHtml(safe)}" alt="${escapeHtml(unescapeAttr(alt))}">`;
        }
        if (name === "a") {
            const href = safeUrl(unescapeAttr(attr(attrs, "href")));
            if (!href) return "";
            const external = /^https?:/i.test(href);
            const extra = external ? ' rel="noopener noreferrer" target="_blank"' : "";
            return `<a href="${escapeHtml(href)}"${extra}>`;
        }
        return `<${name}>`;
    });
}

function attr(source, name) {
    const match = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(source);
    return match ? (match[2] ?? match[3] ?? "") : "";
}

function unescapeAttr(value) {
    return String(value)
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, "\"")
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
}
