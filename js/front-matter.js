/**
 * Small front-matter reader for posts/*.md.
 * Supports title, date, summary, and a tags list. No nested YAML.
 */

export function parseFrontMatter(raw) {
    const data = {};
    const lines = String(raw || "").split(/\r?\n/);
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];
        if (!line.trim()) {
            index += 1;
            continue;
        }
        const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
        if (!match) {
            index += 1;
            continue;
        }
        const key = match[1];
        const value = match[2].trim();
        if (value === "") {
            const items = [];
            let next = index + 1;
            while (next < lines.length && /^\s+-\s+/.test(lines[next])) {
                items.push(unquote(lines[next].replace(/^\s+-\s+/, "").trim()));
                next += 1;
            }
            data[key] = items;
            index = next;
            continue;
        }
        if (value.startsWith("[") && value.endsWith("]")) {
            data[key] = value
                .slice(1, -1)
                .split(",")
                .map((item) => unquote(item.trim()))
                .filter(Boolean);
        } else {
            data[key] = unquote(value);
        }
        index += 1;
    }

    return data;
}

function unquote(value) {
    return String(value).replace(/^["']|["']$/g, "");
}

export function normalizeDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
    if (!match) return "";
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return "";
    return `${match[1]}-${match[2]}-${match[3]}`;
}

export function parsePost(markdown, slug) {
    const text = String(markdown || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
    let body = text;
    let meta = {};
    if (text.startsWith("---\n")) {
        const end = text.indexOf("\n---", 3);
        if (end !== -1) {
            meta = parseFrontMatter(text.slice(4, end));
            body = text.slice(end + 4).replace(/^\n/, "");
        }
    }
    const tags = Array.isArray(meta.tags)
        ? meta.tags.map((tag) => String(tag).trim()).filter(Boolean)
        : [];
    return {
        slug,
        title: String(meta.title || "").trim(),
        date: normalizeDate(meta.date),
        summary: String(meta.summary || "").trim(),
        tags,
        body: body.trim(),
    };
}

export function isSlug(slug) {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || ""));
}
