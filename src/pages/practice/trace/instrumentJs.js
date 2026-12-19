// Rewrites a learner's JavaScript so that running it records a step-by-step
// trace. The program's behaviour is unchanged; calls to four hooks are added:
//
//   __avStep(line, get, names)     before every statement
//   __avEnter(name, line, get, names) when a function starts
//   __avRet(line, value)           when a function returns a value
//   __avLeave(frame)               when a function finishes (finally)
//
// `get(i)` reads the i-th visible variable. The worker calls it inside
// try/catch, so variables still in their temporal dead zone are skipped.
// Line numbers always refer to the learner's original code.
import { parse } from 'acorn';
import { generate } from 'astring';

const HOOK_PREFIX = '__av';

function id(name) { return { type: 'Identifier', name }; }
function lit(value) { return { type: 'Literal', value }; }
function call(callee, args) { return { type: 'CallExpression', callee: id(callee), arguments: args, optional: false }; }
function exprStmt(expression) { return { type: 'ExpressionStatement', expression }; }

// (__k) => { switch (__k) { case 0: return a; case 1: return b; } }
function getterFor(names) {
  return {
    type: 'ArrowFunctionExpression',
    params: [id('__avK')],
    body: {
      type: 'BlockStatement',
      body: [{
        type: 'SwitchStatement',
        discriminant: id('__avK'),
        cases: names.map((name, i) => ({ type: 'SwitchCase', test: lit(i), consequent: [{ type: 'ReturnStatement', argument: id(name) }] })),
      }],
    },
    expression: false,
    async: false,
    generator: false,
  };
}

function namesLiteral(names) {
  return { type: 'ArrayExpression', elements: names.map((n) => lit(n)) };
}

// --- Scope analysis --------------------------------------------------------

function patternNames(pattern, out = []) {
  if (!pattern) return out;
  switch (pattern.type) {
    case 'Identifier': out.push(pattern.name); break;
    case 'ObjectPattern': pattern.properties.forEach((p) => patternNames(p.type === 'RestElement' ? p.argument : p.value, out)); break;
    case 'ArrayPattern': pattern.elements.forEach((e) => patternNames(e, out)); break;
    case 'RestElement': patternNames(pattern.argument, out); break;
    case 'AssignmentPattern': patternNames(pattern.left, out); break;
    default: break;
  }
  return out;
}

// `var` declarations and function declarations anywhere in a function body
// (not inside nested functions) belong to the function scope.
function hoistedNames(body) {
  const names = [];
  const visit = (node) => {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'FunctionDeclaration') { if (node.id) names.push(node.id.name); return; }
    if (node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression' || node.type === 'ClassDeclaration' || node.type === 'ClassExpression') return;
    if (node.type === 'VariableDeclaration' && node.kind === 'var') node.declarations.forEach((d) => patternNames(d.id, names));
    for (const key of Object.keys(node)) {
      const child = node[key];
      if (Array.isArray(child)) child.forEach(visit);
      else if (child && typeof child.type === 'string' && key !== 'loc') visit(child);
    }
  };
  visit(body);
  return names;
}

// let / const / class declared directly in a block.
function blockNames(statements) {
  const names = [];
  for (const s of statements) {
    if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach((d) => patternNames(d.id, names));
    if (s.type === 'ClassDeclaration' && s.id) names.push(s.id.name);
    if (s.type === 'FunctionDeclaration' && s.id) names.push(s.id.name);
  }
  return names;
}

function visible(scopes) {
  const seen = new Set();
  const out = [];
  for (let i = scopes.length - 1; i >= 0; i -= 1) {
    for (const name of scopes[i]) {
      if (!seen.has(name) && !name.startsWith(HOOK_PREFIX)) { seen.add(name); out.push(name); }
    }
  }
  return out;
}

// --- Rewriting -------------------------------------------------------------

function stepFor(node, scopes) {
  const names = visible(scopes);
  return exprStmt(call('__avStep', [lit(node.loc.start.line), getterFor(names), namesLiteral(names)]));
}

// Wrap a bare statement (e.g. the body of `if (x) y = 1;`) in a block. When it
// sits on the same line as its parent, the parent's step already covers it,
// so no second step is recorded for that line.
function asBlock(statement, parent) {
  if (statement.type === 'BlockStatement') return statement;
  const sameLine = parent && statement.loc && parent.loc && statement.loc.start.line === parent.loc.start.line;
  return { type: 'BlockStatement', body: [statement], avSkipFirstStep: sameLine };
}

function instrumentStatements(statements, scopes, skipFirstStep = false) {
  const blockScope = blockNames(statements);
  const inner = [...scopes, blockScope];
  const out = [];
  for (const [index, statement] of statements.entries()) {
    if (skipFirstStep && index === 0) { out.push(instrumentNode(statement, inner)); continue; }
    if (statement.type !== 'FunctionDeclaration' && statement.type !== 'ClassDeclaration' && statement.type !== 'EmptyStatement') {
      out.push(stepFor(statement, inner));
    }
    out.push(instrumentNode(statement, inner));
  }
  return out;
}

function instrumentFunction(fn, scopes, name) {
  const params = [];
  fn.params.forEach((p) => patternNames(p, params));
  const fnScope = [...params, ...hoistedNames(fn.body)];
  if (fn.id && fn.type === 'FunctionExpression') fnScope.push(fn.id.name);
  const inner = [...scopes, fnScope];
  let bodyStatements;
  if (fn.body.type !== 'BlockStatement') {
    // Expression-bodied arrow: x => x + 1 becomes { return x + 1; }
    bodyStatements = [{ type: 'ReturnStatement', argument: fn.body, loc: fn.body.loc }];
    fn.expression = false;
  } else {
    bodyStatements = fn.body.body;
  }
  if (fn.async || fn.generator) return fn; // not traced
  const instrumented = instrumentStatements(bodyStatements, inner);
  const enter = {
    type: 'VariableDeclaration',
    kind: 'const',
    declarations: [{
      type: 'VariableDeclarator',
      id: id('__avFrame'),
      init: call('__avEnter', [lit(name || '(anonymous)'), lit(fn.loc.start.line), getterFor(params), namesLiteral(params)]),
    }],
  };
  fn.body = {
    type: 'BlockStatement',
    body: [enter, {
      type: 'TryStatement',
      block: { type: 'BlockStatement', body: instrumented },
      handler: null,
      finalizer: { type: 'BlockStatement', body: [exprStmt(call('__avLeave', [id('__avFrame')]))] },
    }],
  };
  return fn;
}

function functionName(node, parent, key) {
  if (node.id) return node.id.name;
  if (parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier') return parent.id.name;
  if (parent?.type === 'MethodDefinition' || parent?.type === 'Property') return parent.key?.name || parent.key?.value;
  if (parent?.type === 'AssignmentExpression' && parent.left.type === 'Identifier') return parent.left.name;
  if (parent?.type === 'AssignmentExpression' && parent.left.type === 'MemberExpression') return parent.left.property?.name;
  return key === 'callee' ? '(iife)' : null;
}

function instrumentNode(node, scopes, parent = null, parentKey = null) {
  if (!node || typeof node.type !== 'string') return node;

  if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') {
    return instrumentFunction(node, scopes, functionName(node, parent, parentKey));
  }
  if (node.type === 'ReturnStatement') {
    if (node.argument) node.argument = call('__avRet', [lit(node.loc.start.line), instrumentNode(node.argument, scopes, node, 'argument')]);
    else node.argument = call('__avRet', [lit(node.loc.start.line), id('undefined')]);
    return node;
  }
  if (node.type === 'BlockStatement') {
    node.body = instrumentStatements(node.body, scopes, node.avSkipFirstStep === true);
    delete node.avSkipFirstStep;
    return node;
  }
  if (node.type === 'IfStatement') {
    node.test = instrumentNode(node.test, scopes, node, 'test');
    node.consequent = instrumentNode(asBlock(node.consequent, node), scopes, node, 'consequent');
    if (node.alternate) {
      node.alternate = node.alternate.type === 'IfStatement'
        ? instrumentNode(node.alternate, scopes, node, 'alternate')
        : instrumentNode(asBlock(node.alternate, node), scopes, node, 'alternate');
    }
    return node;
  }
  if (node.type === 'ForStatement' || node.type === 'ForInStatement' || node.type === 'ForOfStatement') {
    const loopNames = [];
    const head = node.type === 'ForStatement' ? node.init : node.left;
    if (head?.type === 'VariableDeclaration' && head.kind !== 'var') head.declarations.forEach((d) => patternNames(d.id, loopNames));
    const loopScopes = [...scopes, loopNames];
    for (const key of ['init', 'test', 'update', 'right']) if (node[key]) node[key] = instrumentNode(node[key], loopScopes, node, key);
    node.body = instrumentNode(asBlock(node.body, node), loopScopes, node, 'body');
    return node;
  }
  if (node.type === 'WhileStatement' || node.type === 'DoWhileStatement') {
    node.test = instrumentNode(node.test, scopes, node, 'test');
    node.body = instrumentNode(asBlock(node.body, node), scopes, node, 'body');
    return node;
  }
  if (node.type === 'LabeledStatement') {
    node.body = instrumentNode(node.body, scopes, node, 'body');
    return node;
  }
  if (node.type === 'SwitchStatement') {
    node.discriminant = instrumentNode(node.discriminant, scopes, node, 'discriminant');
    node.cases.forEach((c) => { c.consequent = instrumentStatements(c.consequent, scopes); });
    return node;
  }
  if (node.type === 'TryStatement') {
    node.block = instrumentNode(node.block, scopes, node, 'block');
    if (node.handler) {
      const catchNames = patternNames(node.handler.param);
      node.handler.body = instrumentNode(node.handler.body, [...scopes, catchNames], node.handler, 'body');
    }
    if (node.finalizer) node.finalizer = instrumentNode(node.finalizer, scopes, node, 'finalizer');
    return node;
  }

  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end') continue;
    const child = node[key];
    if (Array.isArray(child)) node[key] = child.map((c) => (c && typeof c.type === 'string' ? instrumentNode(c, scopes, node, key) : c));
    else if (child && typeof child.type === 'string') node[key] = instrumentNode(child, scopes, node, key);
  }
  return node;
}

/**
 * Returns { code } with the instrumented program, or { error, line } when
 * the source does not parse.
 */
export function instrumentJavaScript(source) {
  let ast;
  try {
    ast = parse(source, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: false });
  } catch (error) {
    return { error: `Syntax error: ${error.message.replace(/\s*\(\d+:\d+\)$/, '')}`, line: error.loc?.line ?? null };
  }
  const programScope = [...hoistedNames(ast), ...blockNames(ast.body)];
  ast.body = instrumentStatements(ast.body, [programScope]);
  return { code: generate(ast) };
}
