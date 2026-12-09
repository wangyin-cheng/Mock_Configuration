import CodeMirror from 'codemirror';

export function inspectXml(text) {
  const source = text == null ? '' : String(text);
  if (!source.trim()) return null;
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  const errorNode = doc.getElementsByTagName('parsererror')[0];
  if (!errorNode) return null;
  const raw = (errorNode.textContent || '').replace(/\s+/g, ' ').trim();
  const detected = firstLineColumn(raw);
  const opened = mismatchStart(raw);
  const line = opened.line || detected.line || 1;
  const spot = locate(source, line, opened.tag);
  const column = opened.line ? spot.column : (detected.column || spot.column);
  return {
    line,
    column,
    endColumn: Math.max(spot.endColumn, column),
    detectedLine: detected.line,
    message: formatMessage(raw, opened, detected, line)
  };
}

export function registerXmlLint() {
  CodeMirror.registerHelper('lint', 'xml', (text) => {
    const issue = inspectXml(text);
    if (!issue) return [];
    const line = Math.max(0, issue.line - 1);
    const fromCh = Math.max(0, issue.column - 1);
    const toCh = Math.max(fromCh + 1, issue.endColumn - 1);
    return [{
      from: CodeMirror.Pos(line, fromCh),
      to: CodeMirror.Pos(line, toCh),
      message: issue.message,
      severity: 'error'
    }];
  });
}

function mismatchStart(raw) {
  const matched = raw.match(/mismatch:\s*([A-Za-z0-9_:-]+)\s+line\s+(\d+)/i);
  if (!matched) return { line: null, tag: '' };
  return { tag: matched[1], line: Number(matched[2]) };
}

function firstLineColumn(raw) {
  const matched = raw.match(/error on line\s+(\d+)\s+at column\s+(\d+)/i)
    || raw.match(/第\s*(\d+)\s*行(?:第\s*(\d+)\s*列)?/);
  if (!matched) return { line: null, column: 1 };
  return {
    line: Number(matched[1]),
    column: matched[2] ? Number(matched[2]) : 1
  };
}

function locate(source, line, tagName) {
  const rows = String(source).split('\n');
  const text = rows[line - 1] || '';
  let start = 0;
  if (tagName) {
    const needle = `<${tagName}`;
    const at = text.toLowerCase().indexOf(needle.toLowerCase());
    if (at >= 0) start = at;
  }
  const end = tagName ? start + tagName.length + 1 : start + 1;
  return { column: start + 1, endColumn: Math.max(end, start + 1) };
}

function formatMessage(raw, opened, detected, line) {
  if (opened.line && detected.line && opened.line !== detected.line) {
    const tag = opened.tag ? `<${opened.tag}>` : '标签';
    return `第 ${opened.line} 行的 ${tag} 没有正确结束。到第 ${detected.line} 行才和后面的标签对不上，请补上结束标签或结束斜杠。`;
  }
  return `第 ${line} 行：XML 格式不正确。${hintOf(raw)}`;
}

function hintOf(raw) {
  if (/EntityRef|expecting ';'/i.test(raw)) return '有未转义的 &。';
  if (/Comment/i.test(raw)) return '注释没有结束。';
  if (/AttValue|Unquoted|attribute/i.test(raw)) return '属性引号不完整。';
  if (/Start tag expected|not well-formed/i.test(raw)) return '标签没有写完整。';
  return '请按 XML 格式修改这一行。';
}
