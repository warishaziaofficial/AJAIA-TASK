const path = require('path');
const mammoth = require('mammoth');
const { marked } = require('marked');
const sanitizeHtml = require('sanitize-html');

const SANITIZE_OPTIONS = {
  allowedTags: [
    'h1', 'h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u',
    'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'span', 'div'
  ],
  allowedAttributes: {
    '*': ['style']
  },
  allowedStyles: {
    '*': {
      'text-decoration': [/^underline$/],
      'font-weight': [/^(bold|700)$/],
      'font-style': [/^italic$/]
    }
  }
};

const ALLOWED_EXTENSIONS = ['.txt', '.md', '.docx'];

function sanitizeDocumentHtml(rawHtml) {
  return sanitizeHtml(rawHtml || '<p></p>', SANITIZE_OPTIONS);
}

function escapePlainText(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function parseUploadedFileToDocument(file) {
  if (!file) {
    const err = new Error('Please select a .txt, .md, or .docx file to upload.');
    err.statusCode = 400;
    throw err;
  }

  const originalName = file.originalname || 'Imported Document';
  const ext = path.extname(originalName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    const err = new Error(
      `Unsupported file type "${ext || 'unknown'}". Supported formats: .txt, .md, .docx`
    );
    err.statusCode = 400;
    throw err;
  }

  try {
    let htmlContent = '';

    if (ext === '.txt') {
      const text = file.buffer.toString('utf8');
      const paragraphs = text
        .split(/\r?\n\r?\n/)
        .map((block) => block.trim())
        .filter(Boolean)
        .map((block) => `<p>${escapePlainText(block).replace(/\r?\n/g, '<br>')}</p>`);
      htmlContent = paragraphs.length ? paragraphs.join('') : '<p></p>';
    } else if (ext === '.md') {
      const mdText = file.buffer.toString('utf8');
      htmlContent = marked.parse(mdText);
    } else if (ext === '.docx') {
      const result = await mammoth.convertToHtml({ buffer: file.buffer });
      htmlContent = result.value || '<p></p>';
    }

    const sanitizedContent = sanitizeDocumentHtml(htmlContent);
    const title = (path.basename(originalName, ext).trim() || 'Imported Document').slice(0, 160);

    return { title, content: sanitizedContent };
  } catch (_parseErr) {
    const err = new Error(
      'Could not parse uploaded file. Ensure it is a valid, uncorrupted .txt, .md, or .docx file.'
    );
    err.statusCode = 422;
    throw err;
  }
}

module.exports = {
  ALLOWED_EXTENSIONS,
  sanitizeDocumentHtml,
  parseUploadedFileToDocument
};
