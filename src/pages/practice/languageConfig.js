export const PRACTICE_LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', version: 'ES2022', runnable: true },
  { id: 'typescript', label: 'TypeScript', version: '5.x', runnable: false },
  { id: 'python', label: 'Python 3', version: '3.14', runnable: true },
  { id: 'java', label: 'Java', version: '25', runnable: false },
  { id: 'cpp', label: 'C++', version: 'C++23', runnable: false },
  { id: 'c', label: 'C', version: 'C17', runnable: false },
  { id: 'csharp', label: 'C#', version: '.NET 10', runnable: false },
  { id: 'go', label: 'Go', version: '1.x', runnable: false },
  { id: 'rust', label: 'Rust', version: 'stable', runnable: false },
  { id: 'kotlin', label: 'Kotlin', version: '2.x', runnable: false },
  { id: 'swift', label: 'Swift', version: '6.x', runnable: false },
];

function getJavascriptParams(solution = '') {
  return solution.match(/function\s+solve\s*\(([^)]*)\)/)?.[1]?.trim() || '';
}

// A one-line example call, so Python learners see the exact input shapes
// (lists for arrays, linked lists and level-order trees; None for null).
function pythonExample(names, example) {
  if (!example || !Array.isArray(example.input)) return '';
  const toPython = (value) => JSON.stringify(value)
    .replace(/\bnull\b/g, 'None').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False');
  const call = example.input.map(toPython).join(', ');
  const line = `    # Example: solve(${call}) returns ${toPython(example.expected)}\n`;
  return line.length <= 160 ? line : '';
}

// Problems judged through an object harness (see public/judgeCore.js) need
// their own starter: real nodes, or two functions that run separately.
function harnessStarter(solution, language) {
  const py = language === 'python';
  if (language !== 'javascript' && !py) return null;
  if (/function\s+encode\s*\(/.test(solution) && /function\s+decode\s*\(/.test(solution)) {
    return py
      ? 'def encode(strs):\n    # Return one string that holds every string in strs\n    pass\n\n\ndef decode(s):\n    # Runs separately: rebuild the list from s alone\n    pass'
      : 'function encode(strs) {\n  // Return one string that holds every string in strs\n}\n\nfunction decode(str) {\n  // Runs separately: rebuild the list from str alone\n}';
  }
  if (/function\s+serialize\s*\(/.test(solution)) {
    return py
      ? '# class TreeNode: val, left, right  (provided)\n\ndef serialize(root):\n    # Return a string that describes the whole tree\n    pass\n\n\ndef deserialize(data):\n    # Runs separately: rebuild the tree from data alone\n    pass'
      : '// class TreeNode { val; left; right } is provided\n\nfunction serialize(root) {\n  // Return a string that describes the whole tree\n}\n\nfunction deserialize(data) {\n  // Runs separately: rebuild the tree from data alone\n}';
  }
  if (/function\s+solve\s*\(\s*head\s*\)/.test(solution) && /\.random\b/.test(solution)) {
    return py
      ? '# class Node: val, next, random  (provided: Node(val, next=None, random=None))\n\ndef solve(head):\n    # Return the head of a deep copy\n    pass'
      : '// class Node { val; next; random } is provided: new Node(val, next, random)\n\nfunction solve(head) {\n  // Return the head of a deep copy\n}';
  }
  if (/function\s+solve\s*\(\s*node\s*\)/.test(solution) && /\.neighbors\b/.test(solution)) {
    return py
      ? '# class Node: val, neighbors  (provided: Node(val, neighbors=None))\n\ndef solve(node):\n    # Return the copy of node (and of every node it reaches)\n    pass'
      : '// class Node { val; neighbors } is provided: new Node(val, neighbors = [])\n\nfunction solve(node) {\n  // Return the copy of node (and of every node it reaches)\n}';
  }
  return null;
}

export function buildStarterCode(solution = '', language = 'javascript', example = null) {
  const special = harnessStarter(solution, language);
  if (special) return special;
  const params = getJavascriptParams(solution);
  const names = params ? params.split(',').map((name) => name.trim()).filter(Boolean) : [];
  const joined = names.join(', ');

  const templates = {
    javascript: `function solve(${joined}) {\n  // Write your solution here\n}`,
    typescript: `function solve(${names.map((name) => `${name}: unknown`).join(', ')}): unknown {\n  // Write your solution here\n}`,
    python: `def solve(${names.map((name) => name.replace(/^\.\.\./, '*')).join(', ') || '*args'}):\n${pythonExample(names, example)}    # Write your solution here\n    pass`,
    java: `class Solution {\n    public Object solve(${names.map((name) => `Object ${name}`).join(', ')}) {\n        // Write your solution here\n        return null;\n    }\n}`,
    cpp: `class Solution {\npublic:\n    auto solve(${names.map((name) => `auto ${name}`).join(', ')}) {\n        // Write your solution here\n    }\n};`,
    c: `void* solve(${names.map((name) => `void* ${name}`).join(', ') || 'void'}) {\n    /* Write your solution here */\n    return NULL;\n}`,
    csharp: `public class Solution {\n    public object Solve(${names.map((name) => `object ${name}`).join(', ')}) {\n        // Write your solution here\n        return null;\n    }\n}`,
    go: `func solve(${names.map((name) => `${name} interface{}`).join(', ')}) interface{} {\n\t// Write your solution here\n\treturn nil\n}`,
    rust: `impl Solution {\n    pub fn solve(${names.map((name) => `${name}: &dyn std::any::Any`).join(', ')}) {\n        // Write your solution here\n    }\n}`,
    kotlin: `class Solution {\n    fun solve(${names.map((name) => `${name}: Any`).join(', ')}): Any? {\n        // Write your solution here\n        return null\n    }\n}`,
    swift: `class Solution {\n    func solve(${names.map((name) => `${name}: Any`).join(', ')}) -> Any? {\n        // Write your solution here\n        return nil\n    }\n}`,
  };

  return templates[language] || templates.javascript;
}

export function getLanguage(languageId) {
  return PRACTICE_LANGUAGES.find((language) => language.id === languageId) || PRACTICE_LANGUAGES[0];
}
