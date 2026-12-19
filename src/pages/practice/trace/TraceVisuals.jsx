// Drawing components for the step tracer: arrays with pointer arrows, grids
// (DP tables, boards), maps and sets, linked lists, trees, variables, the
// call stack and the recursion tree.

export function ArrayView({ array }) {
  const byIndex = new Map();
  (array.pointers || []).forEach((p) => {
    const list = byIndex.get(p.value) || [];
    list.push(p.name);
    byIndex.set(p.value, list);
  });
  const width = array.items.length + (byIndex.has(array.items.length) ? 1 : 0);
  const vertical = array.kind === 'stack';
  return (
    <figure className={`trace-array ${vertical ? 'is-stack' : ''} ${array.changed ? 'is-changed' : ''}`} aria-label={`${array.name}: ${array.items.join(', ')}`}>
      <figcaption>
        <code>{array.name}</code>
        <span>{array.kind === 'string' ? 'string' : array.kind}{array.len > array.items.length ? ` · showing ${array.items.length} of ${array.len}` : ` · ${array.items.length}`}</span>
      </figcaption>
      <div className="trace-array__cells" role="list">
        {Array.from({ length: width }, (_, i) => (
          <div key={i} className={`trace-cell ${array.changedCells?.[i] ? 'is-changed' : ''} ${i >= array.items.length ? 'is-past-end' : ''} ${byIndex.has(i) ? 'is-pointed' : ''}`} role="listitem">
            <b>{i < array.items.length ? array.items[i] : ''}</b>
            <small>{i}</small>
            {byIndex.has(i) && <em className="trace-pointer">{byIndex.get(i).join(' ')}</em>}
          </div>
        ))}
        {array.items.length === 0 && <span className="trace-empty">empty</span>}
      </div>
      {byIndex.has(-1) && <p className="trace-note">{byIndex.get(-1).join(', ')} = -1 (before the start)</p>}
    </figure>
  );
}

export function GridView({ grid }) {
  return (
    <figure className={`trace-grid ${grid.changed ? 'is-changed' : ''}`}>
      <figcaption><code>{grid.name}</code><span>{grid.rows.length} × {grid.rows[0]?.length || 0}{grid.cursor ? ` · [${grid.cursor.label}] = [${grid.cursor.row}, ${grid.cursor.col}]` : ''}</span></figcaption>
      <div className="trace-grid__scroll">
        <table>
          <thead><tr><th aria-hidden="true" />{grid.rows[0]?.map((_, c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>
            {grid.rows.map((row, r) => (
              <tr key={r}>
                <th scope="row">{r}</th>
                {row.map((cell, c) => <td key={c} className={`${cell.changed ? 'is-changed' : ''} ${grid.cursor && grid.cursor.row === r && grid.cursor.col === c ? 'is-cursor' : ''}`}>{cell.text}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function MapView({ map }) {
  return (
    <figure className={`trace-map ${map.changed ? 'is-changed' : ''}`}>
      <figcaption><code>{map.name}</code><span>{map.cls || (map.kind === 'set' ? 'set' : 'map')} · {map.len}</span></figcaption>
      {map.rows.length === 0 ? <span className="trace-empty">empty</span> : (
        <div className="trace-map__rows">
          {map.rows.map((row, i) => (
            <div key={i} className={row.isNew ? 'is-new' : ''}>
              <code>{row.key}</code>
              {row.value !== null && <><i aria-hidden="true">→</i><code>{row.value}</code></>}
            </div>
          ))}
        </div>
      )}
    </figure>
  );
}

export function ListView({ list }) {
  return (
    <figure className="trace-list">
      <figcaption><code>linked list</code><span>{list.nodes.length} node{list.nodes.length === 1 ? '' : 's'}{list.cycleTo ? ' · has a cycle' : ''}</span></figcaption>
      <div className="trace-list__nodes">
        {list.nodes.map((node, i) => (
          <div key={node.id} className={`trace-node ${node.labels.length ? 'is-pointed' : ''} ${list.cycleTo === node.id ? 'is-cycle-target' : ''}`}>
            {node.labels.length > 0 && <em className="trace-pointer">{node.labels.join(' ')}</em>}
            <b>{node.label}</b>
            {i < list.nodes.length - 1 ? <i aria-hidden="true">→</i> : <i aria-hidden="true">{list.cycleTo ? '↺' : '→ null'}</i>}
          </div>
        ))}
      </div>
    </figure>
  );
}

const TREE_COLUMN = 34;
const TREE_ROW = 54;

export function TreeView({ tree }) {
  const depth = Math.max(0, ...tree.nodes.map((n) => n.depth));
  const width = Math.max(1, tree.columns) * TREE_COLUMN + 8;
  const height = (depth + 1) * TREE_ROW + 12;
  const byId = new Map(tree.nodes.map((n) => [n.id, n]));
  const pos = (n) => ({ x: 4 + n.column * TREE_COLUMN + TREE_COLUMN / 2, y: 28 + n.depth * TREE_ROW });
  return (
    <figure className="trace-tree">
      <figcaption><code>tree</code><span>{tree.nodes.length} nodes</span></figcaption>
      <div className="trace-tree__scroll">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Tree with ${tree.nodes.length} nodes`}>
          {tree.nodes.filter((n) => n.parent).map((n) => {
            const a = pos(byId.get(n.parent)); const b = pos(n);
            return <line key={`e${n.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
          {tree.nodes.map((n) => {
            const p = pos(n);
            return (
              <g key={n.id} className={n.labels.length ? 'is-pointed' : ''} transform={`translate(${p.x} ${p.y})`}>
                <circle r="14" />
                <text textAnchor="middle" dy="4">{n.label}</text>
                {n.labels.length > 0 && <text className="trace-tree__label" textAnchor="middle" dy="-19">{n.labels.join(' ')}</text>}
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}

export function VariablesView({ scalars, others }) {
  const rows = [...scalars, ...others];
  if (!rows.length) return null;
  return (
    <div className="trace-vars" role="table" aria-label="Variables">
      {rows.map((v) => (
        <div key={v.name} className={v.changed ? 'is-changed' : ''} role="row">
          <code role="cell">{v.name}</code>
          <span role="cell">{v.text}</span>
        </div>
      ))}
    </div>
  );
}

export function CallStackView({ frames }) {
  if (frames.length <= 1) return null;
  return (
    <div className="trace-stack" aria-label="Call stack">
      <span>Call stack</span>
      <ol>
        {[...frames].reverse().map((frame, i) => (
          <li key={`${frame.step}-${i}`} className={i === 0 ? 'is-active' : ''}><code>{frame.fn}({frame.args})</code></li>
        ))}
      </ol>
    </div>
  );
}

function RecursionNode({ node, current, onJump }) {
  const active = current >= node.step && (node.endStep === undefined || current <= node.endStep);
  const done = node.endStep !== undefined && current > node.endStep;
  const pending = current < node.step;
  return (
    <li className={`${active ? 'is-active' : ''} ${done ? 'is-done' : ''} ${pending ? 'is-pending' : ''}`}>
      <button type="button" onClick={() => onJump(node.step)}>
        <code>{node.fn}({node.args})</code>
        {done && node.ret !== null && <span>= {node.ret}</span>}
      </button>
      {node.children.length > 0 && (
        <ul>{node.children.map((child, i) => <RecursionNode key={`${child.step}-${i}`} node={child} current={current} onJump={onJump} />)}</ul>
      )}
    </li>
  );
}

export function RecursionTreeView({ tree, current, onJump }) {
  if (!tree.recursive || !tree.root.children.length) return null;
  return (
    <div className="trace-recursion">
      <span>Recursion tree · {tree.calls} calls{tree.truncated ? ' (first 160 shown)' : ''}</span>
      <ul>{tree.root.children.map((node, i) => <RecursionNode key={`${node.step}-${i}`} node={node} current={current} onJump={onJump} />)}</ul>
    </div>
  );
}
