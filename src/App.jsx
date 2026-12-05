import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const OWNERS = [
  'Yudhister',
  'Aakash',
  'Mumal',
  'Vishaka',
  'Civil',
  'Purchase',
  'Agency',
];

const QUICK_DEPARTMENTS = ['Civil', 'Purchase', 'Sales', 'Electrical', 'Architecture', 'Plumbing'];

// ============================================================================
// API HELPERS
// ============================================================================
async function fetchChecklist() {
  const res = await fetch(`${API_BASE}/checklist`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to load checklist (${res.status})`);
  return res.json();
}

async function syncChecklist(sinceVersion) {
  const res = await fetch(`${API_BASE}/checklist/sync?since=${encodeURIComponent(sinceVersion || 0)}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Sync failed (${res.status})`);
  return res.json();
}

async function updateChecklistItem(itemId, payload) {
  const res = await fetch(`${API_BASE}/checklist/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to update item (${res.status})`);
  return res.json();
}

async function createChecklistItem(payload) {
  const res = await fetch(`${API_BASE}/checklist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to create item (${res.status})`);
  }
  return res.json();
}

async function deleteChecklistItem(itemId) {
  const res = await fetch(`${API_BASE}/checklist/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete item (${res.status})`);
  return res.json();
}

async function deleteChecklistGroup({ departmentId, phase, subhead }) {
  const params = new URLSearchParams();
  if (departmentId) params.set('departmentId', departmentId);
  if (phase !== undefined && phase !== null && phase !== '') params.set('phase', String(phase));
  if (subhead) params.set('subhead', subhead);
  const res = await fetch(`${API_BASE}/checklist?${params.toString()}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete section (${res.status})`);
  return res.json();
}

async function createDepartment(payload) {
  const res = await fetch(`${API_BASE}/departments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to create column (${res.status})`);
  }
  return res.json();
}

async function deleteDepartment(deptId) {
  const res = await fetch(`${API_BASE}/departments/${encodeURIComponent(deptId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to remove column (${res.status})`);
  return res.json();
}

async function addDepartmentSubhead(deptId, subhead) {
  const res = await fetch(`${API_BASE}/departments/${encodeURIComponent(deptId)}/subheads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subhead }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to add subhead (${res.status})`);
  }
  return res.json();
}

async function removeDepartmentSubhead(deptId, subhead) {
  const res = await fetch(
    `${API_BASE}/departments/${encodeURIComponent(deptId)}/subheads?name=${encodeURIComponent(subhead)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) throw new Error(`Failed to remove subhead (${res.status})`);
  return res.json();
}

function calcProgress(list) {
  const total = list.length;
  const done = list.filter((i) => i.done).length;
  return { total, done, pct: total ? Math.round((done * 100) / total) : 0 };
}

function buildDepartmentGroups(dept, filteredItems, phases, showEmptySubheads) {
  const groupsMap = new Map();

  if (showEmptySubheads && Array.isArray(dept.subheads)) {
    dept.subheads.forEach((sh) => {
      const key = `custom:${sh}`;
      groupsMap.set(key, { key, label: sh, subheadName: sh, isCustomSubhead: true, items: [] });
    });
  }

  filteredItems.forEach((item) => {
    if (item.subhead) {
      const key = `custom:${item.subhead}`;
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          label: item.subhead,
          subheadName: item.subhead,
          isCustomSubhead: true,
          items: [],
        });
      }
      groupsMap.get(key).items.push(item);
    } else {
      const ph = phases[item.phase];
      const label = ph ? `${ph.title} (${ph.timeframe})` : `Phase ${item.phase}`;
      const key = `phase:${item.phase}`;
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          label,
          subheadName: '',
          phase: item.phase,
          isCustomSubhead: false,
          items: [],
        });
      }
      groupsMap.get(key).items.push(item);
    }
  });

  return Array.from(groupsMap.values());
}

function getPageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('…');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push('…');
  pages.push(total);
  return pages;
}

// ============================================================================
// PAGINATION BAR
// ============================================================================
function PaginationBar({
  page,
  totalPages,
  totalCount,
  pageSize,
  pageSizeOptions,
  unitLabel,
  onPageChange,
  onPageSizeChange,
}) {
  if (totalCount === 0) return null;

  const isAll = pageSize === 0;
  const start = isAll ? 1 : (page - 1) * pageSize + 1;
  const end = isAll ? totalCount : Math.min(page * pageSize, totalCount);
  const pageNumbers = isAll ? [1] : getPageNumbers(page, totalPages);

  return (
    <nav className="pager" aria-label="Pagination">
      <div className="pager-info">
        Showing <strong>{start}–{end}</strong> of <strong>{totalCount}</strong> {unitLabel}
      </div>

      <div className="pager-right">
        <label className="pager-size">
          <span>Per page</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 0 ? 'All' : opt}
              </option>
            ))}
          </select>
        </label>

        {!isAll && totalPages > 1 && (
          <div className="pager-btns">
            <button
              type="button"
              className="pg-btn"
              disabled={page <= 1}
              onClick={() => onPageChange(1)}
              aria-label="First page"
            >
              «
            </button>
            <button
              type="button"
              className="pg-btn"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              Prev
            </button>

            <span className="pg-nums">
              {pageNumbers.map((p, idx) =>
                p === '…' ? (
                  <span key={`e-${idx}`} className="pg-ellipsis">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    className={`pg-btn${p === page ? ' active' : ''}`}
                    onClick={() => onPageChange(p)}
                    aria-current={p === page ? 'page' : undefined}
                  >
                    {p}
                  </button>
                )
              )}
            </span>

            <span className="pg-mobile-label">
              {page} / {totalPages}
            </span>

            <button
              type="button"
              className="pg-btn"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
            </button>
            <button
              type="button"
              className="pg-btn"
              disabled={page >= totalPages}
              onClick={() => onPageChange(totalPages)}
              aria-label="Last page"
            >
              »
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

// ============================================================================
// CHECKLIST ROW
// ============================================================================
function ChecklistRow({ item, showDept, onToggleDone, onFieldChange, onDelete }) {
  const [open, setOpen] = useState(false);
  const hasDetails = Boolean(item.owner || item.dueDate || item.note);

  return (
    <div className={`row${item.done ? ' done' : ''}${open ? ' open' : ''}`}>
      <input
        type="checkbox"
        id={`c-${item.itemId}`}
        checked={Boolean(item.done)}
        onChange={(e) => onToggleDone(item.itemId, e.target.checked)}
      />
      <div className="rt">
        <div className="rt-main">
          <label htmlFor={`c-${item.itemId}`}>{item.text}</label>
          <span className="tags-inline">
            {item.isNewItem && <span className="tg n">NEW</span>}
            {item.owner && <span className="tg o">{item.owner}</span>}
            {item.dueDate && <span className="tg dt-tg">{item.dueDate}</span>}
            {showDept && <span className="tg d">{item.departmentName}</span>}
          </span>
        </div>

        {open && (
          <div className="det">
            <select
              className="ow"
              value={item.owner || ''}
              onChange={(e) => onFieldChange(item.itemId, 'owner', e.target.value)}
            >
              <option value="">Owner</option>
              {OWNERS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              {item.owner && !OWNERS.includes(item.owner) && (
                <option value={item.owner}>{item.owner}</option>
              )}
            </select>
            <input
              className="dt"
              type="date"
              value={item.dueDate || ''}
              onChange={(e) => onFieldChange(item.itemId, 'dueDate', e.target.value)}
            />
            <input
              className="nt"
              placeholder="Note / status"
              value={item.note || ''}
              onChange={(e) => onFieldChange(item.itemId, 'note', e.target.value)}
            />
          </div>
        )}
      </div>

      <div className="row-actions">
        <button
          type="button"
          className={`ex${hasDetails ? ' has' : ''}`}
          onClick={() => setOpen((v) => !v)}
        >
          {hasDetails ? 'Notes' : '+ Details'}
        </button>
        <button
          type="button"
          className="ex del"
          title="Delete item"
          onClick={() => onDelete(item)}
        >
          Delete
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// SUBHEAD INLINE ADDER
// ============================================================================
function SubheadAdder({ onAdd }) {
  const [adding, setAdding] = useState(false);
  const [value, setValue] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!value.trim()) return;
    await onAdd(value.trim());
    setValue('');
    setAdding(false);
  }

  if (!adding) {
    return (
      <button type="button" className="mini-btn" onClick={() => setAdding(true)}>
        + Subhead
      </button>
    );
  }

  return (
    <form className="subhead-form" onSubmit={submit}>
      <input
        placeholder="Subhead name..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      <button type="submit" className="mini-btn primary">
        Add
      </button>
      <button
        type="button"
        className="mini-btn"
        onClick={() => {
          setAdding(false);
          setValue('');
        }}
      >
        Cancel
      </button>
    </form>
  );
}

// ============================================================================
// DEPARTMENT COLUMN CARD (Responsive Grid Board View)
// ============================================================================
function DepartmentColumn({
  dept,
  allItems,
  groups,
  onRemoveColumn,
  onAddSubhead,
  onRemoveSubhead,
  onDeleteGroup,
  onOpenAddItem,
  onToggleDone,
  onFieldChange,
  onDeleteItem,
}) {
  const { total, done, pct } = calcProgress(allItems);
  const isFull = total > 0 && done === total;

  return (
    <article className={`col-card${isFull ? ' full' : ''}`}>
      <div className="col-head">
        <div className="col-title-row">
          <h2>{dept.name}</h2>
          <button
            type="button"
            className="col-remove"
            title={`Remove ${dept.name} column`}
            onClick={() => onRemoveColumn(dept)}
          >
            Remove
          </button>
        </div>

        <div className="col-meta">
          <span className="cnt">
            {done} / {total} ({pct}%)
          </span>
          <div className="mini">
            <i style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="col-toolbar">
          <SubheadAdder onAdd={(name) => onAddSubhead(dept.id, name)} />
          <button
            type="button"
            className="mini-btn primary"
            onClick={() => onOpenAddItem(dept.id, '')}
          >
            + Item
          </button>
        </div>
      </div>

      <div className="col-body">
        {groups.length === 0 ? (
          <div className="col-empty">
            No items yet. Click <b>+ Subhead</b> or <b>+ Item</b> to start this column.
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.key} className="subhead-block">
              <div className="grp grp-flex">
                <span className="grp-title">{group.label}</span>
                <span className="grp-actions">
                  <button
                    type="button"
                    className="grp-btn"
                    title="Add item under this subhead"
                    onClick={() => onOpenAddItem(dept.id, group.subheadName, group.phase)}
                  >
                    + Item
                  </button>
                  {group.isCustomSubhead ? (
                    <button
                      type="button"
                      className="grp-btn del"
                      title="Delete subhead"
                      onClick={() => onRemoveSubhead(dept.id, group.subheadName)}
                    >
                      Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="grp-btn del"
                      title={`Delete all items in ${group.label}`}
                      onClick={() =>
                        onDeleteGroup({
                          departmentId: dept.id,
                          phase: group.phase,
                          label: `${dept.name} — ${group.label}`,
                          count: group.items.length,
                        })
                      }
                    >
                      Delete
                    </button>
                  )}
                </span>
              </div>
              {group.items.length === 0 ? (
                <div className="subhead-empty">No items under this subhead</div>
              ) : (
                group.items.map((item) => (
                  <ChecklistRow
                    key={item.itemId}
                    item={item}
                    showDept={false}
                    onToggleDone={onToggleDone}
                    onFieldChange={onFieldChange}
                    onDelete={onDeleteItem}
                  />
                ))
              )}
            </div>
          ))
        )}
      </div>
    </article>
  );
}

// ============================================================================
// COLLAPSIBLE SECTION (By Department List & By Phase Views)
// ============================================================================
function ChecklistSection({
  sectionKey,
  dept,
  phaseId,
  title,
  subtitle,
  allItems,
  groups,
  isShut,
  onToggleShut,
  onRemoveColumn,
  onAddSubhead,
  onRemoveSubhead,
  onDeleteGroup,
  onOpenAddItem,
  onToggleDone,
  onFieldChange,
  onDelete,
}) {
  const { total, done: doneCount, pct } = calcProgress(allItems);
  const isFull = total > 0 && doneCount === total;

  return (
    <section className={`sec${isShut ? ' shut' : ''}${isFull ? ' full' : ''}`}>
      <div className="sh" onClick={() => onToggleShut(sectionKey)}>
        <h2>
          {title}
          {subtitle && <small>{subtitle}</small>}
        </h2>
        <span className="cnt">
          {doneCount} / {total} ({pct}%)
        </span>
        <div className="mini">
          <i style={{ width: `${pct}%` }} />
        </div>
        {dept ? (
          <button
            type="button"
            className="col-remove"
            title={`Remove ${dept.name} column`}
            onClick={(e) => {
              e.stopPropagation();
              onRemoveColumn(dept);
            }}
          >
            Delete
          </button>
        ) : (
          phaseId && (
            <button
              type="button"
              className="col-remove"
              title={`Delete all items in ${title}`}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteGroup({
                  phase: phaseId,
                  label: title,
                  count: allItems.length,
                });
              }}
            >
              Delete
            </button>
          )
        )}
        <span className="chev">▾</span>
      </div>

      <div className="sb">
        {dept && (
          <div className="sec-toolbar">
            <SubheadAdder onAdd={(name) => onAddSubhead(dept.id, name)} />
            <button
              type="button"
              className="mini-btn primary"
              onClick={() => onOpenAddItem(dept.id, '')}
            >
              + Add item
            </button>
          </div>
        )}
        {groups.length === 0 ? (
          <div className="col-empty">No items in this section yet.</div>
        ) : (
          groups.map((group) => (
            <div key={group.key}>
              <div className="grp grp-flex">
                <span className="grp-title">{group.label}</span>
                {dept ? (
                  <span className="grp-actions">
                    <button
                      type="button"
                      className="grp-btn"
                      onClick={() => onOpenAddItem(dept.id, group.subheadName, group.phase)}
                    >
                      + Item
                    </button>
                    {group.isCustomSubhead ? (
                      <button
                        type="button"
                        className="grp-btn del"
                        title="Delete subhead"
                        onClick={() => onRemoveSubhead(dept.id, group.subheadName)}
                      >
                        Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="grp-btn del"
                        title={`Delete all items in ${group.label}`}
                        onClick={() =>
                          onDeleteGroup({
                            departmentId: dept.id,
                            phase: group.phase,
                            label: `${dept.name} — ${group.label}`,
                            count: group.items.length,
                          })
                        }
                      >
                        Delete
                      </button>
                    )}
                  </span>
                ) : (
                  phaseId &&
                  group.departmentId && (
                    <span className="grp-actions">
                      <button
                        type="button"
                        className="grp-btn del"
                        title={`Delete ${group.label} items in ${title}`}
                        onClick={() =>
                          onDeleteGroup({
                            departmentId: group.departmentId,
                            phase: phaseId,
                            label: `${title} — ${group.label}`,
                            count: group.items.length,
                          })
                        }
                      >
                        Delete
                      </button>
                    </span>
                  )
                )}
              </div>
              {group.items.length === 0 ? (
                <div className="subhead-empty">No items under this subhead</div>
              ) : (
                group.items.map((item) => (
                  <ChecklistRow
                    key={item.itemId}
                    item={item}
                    showDept={false}
                    onToggleDone={onToggleDone}
                    onFieldChange={onFieldChange}
                    onDelete={onDelete}
                  />
                ))
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}

// ============================================================================
// ADD COLUMN (DEPARTMENT) MODAL
// ============================================================================
function AddColumnModal({ onClose, onAdd }) {
  const [name, setName] = useState('');
  const [subheadsText, setSubheadsText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Column / department name is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const subheads = subheadsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await onAdd({ name: name.trim(), subheads });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not add column.');
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Add New Department Column</h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="col-name">Department / Column Name</label>
            <input
              id="col-name"
              placeholder="e.g. Civil, Purchase, Sales, Electrical..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            <div className="quick-chips">
              {QUICK_DEPARTMENTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="chip"
                  onClick={() => setName(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="col-subheads">Initial Subheads (optional, comma-separated)</label>
            <input
              id="col-subheads"
              placeholder="e.g. Foundation, Structure, Finishing, Handover"
              value={subheadsText}
              onChange={(e) => setSubheadsText(e.target.value)}
            />
          </div>

          {error && <p className="field-err">{error}</p>}

          <div className="modal-actions">
            <button type="button" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={submitting}>
              {submitting ? 'Adding...' : 'Add Column'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// ADD ITEM MODAL
// ============================================================================
function AddItemModal({ departments, phases, defaults, onClose, onAdd }) {
  const [departmentId, setDepartmentId] = useState(
    defaults?.departmentId || departments[0]?.id || ''
  );
  const [phase, setPhase] = useState(defaults?.phase || 1);
  const [subhead, setSubhead] = useState(defaults?.subhead || '');
  const [text, setText] = useState('');
  const [owner, setOwner] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [isNewItem, setIsNewItem] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const selectedDept = departments.find((d) => d.id === departmentId);
  const existingSubheads = selectedDept?.subheads || [];

  async function handleSubmit(e) {
    e.preventDefault();
    if (!departmentId) {
      setError('Please select a department column.');
      return;
    }
    if (!text.trim()) {
      setError('Checklist item description is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onAdd({
        departmentId,
        phase: Number(phase),
        subhead: subhead.trim(),
        text: text.trim(),
        owner: owner.trim(),
        dueDate,
        note: note.trim(),
        isNewItem,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not add item.');
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Add Checklist Item</h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="add-dept">Department Column</label>
              <select
                id="add-dept"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="add-phase">Phase</label>
              <select id="add-phase" value={phase} onChange={(e) => setPhase(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((p) => {
                  const ph = phases[p];
                  return (
                    <option key={p} value={p}>
                      {ph ? `P${p}: ${ph.timeframe}` : `Phase ${p}`}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="add-subhead">Subhead (optional)</label>
            <input
              id="add-subhead"
              list="subhead-suggestions"
              placeholder="Pick or type a subhead (leave blank to group by phase)"
              value={subhead}
              onChange={(e) => setSubhead(e.target.value)}
            />
            <datalist id="subhead-suggestions">
              {existingSubheads.map((sh) => (
                <option key={sh} value={sh} />
              ))}
            </datalist>
          </div>

          <div className="field">
            <label htmlFor="add-text">Task / Checklist Item</label>
            <textarea
              id="add-text"
              rows={3}
              placeholder="Describe the checklist item..."
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
            />
          </div>

          <div className="field-grid">
            <div className="field">
              <label htmlFor="add-owner">Owner (optional)</label>
              <select id="add-owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
                <option value="">Select owner</option>
                {OWNERS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="add-due">Due Date (optional)</label>
              <input id="add-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="add-note">Note / Status (optional)</label>
            <input id="add-note" placeholder="Additional notes" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={isNewItem}
              onChange={(e) => setIsNewItem(e.target.checked)}
            />
            <span>Tag as NEW suggestion</span>
          </label>

          {error && <p className="field-err">{error}</p>}

          <div className="modal-actions">
            <button type="button" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={submitting}>
              {submitting ? 'Saving...' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN APP
// ============================================================================
export default function App() {
  const [phases, setPhases] = useState({});
  const [departments, setDepartments] = useState([]);
  const [items, setItems] = useState([]);

  const [view, setView] = useState('C'); // 'C' = Columns, 'D' = By department, 'P' = By phase
  const [query, setQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterOwner, setFilterOwner] = useState('all');
  const [filterPhase, setFilterPhase] = useState(0);
  const [shutMap, setShutMap] = useState({});
  const [allShut, setAllShut] = useState(false);

  // Pagination state
  const [page, setPage] = useState(1);
  const [colPageSize, setColPageSize] = useState(6);
  const [phaseItemPageSize, setPhaseItemPageSize] = useState(50);

  // UI state
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('checklist-theme') || 'auto');
  const [syncState, setSyncState] = useState({ type: 'info', text: 'Loading checklist...' });
  const [toastMsg, setToastMsg] = useState('');
  const [reportText, setReportText] = useState('');
  const [showReportBox, setShowReportBox] = useState(false);
  const [showAddColumnModal, setShowAddColumnModal] = useState(false);
  const [addItemDefaults, setAddItemDefaults] = useState(null);

  const timersRef = useRef({});
  const toastTimerRef = useRef(null);
  const versionRef = useRef(0);
  const pendingItemsRef = useRef(new Set());
  const channelRef = useRef(null);
  const syncingRef = useRef(false);

  // Notify other tabs in the same browser instantly
  const broadcastMutation = useCallback((version) => {
    if (version && version > versionRef.current) {
      versionRef.current = version;
    }
    try {
      channelRef.current?.postMessage({ type: 'sync', version: versionRef.current });
    } catch {
      // BroadcastChannel unsupported or closed
    }
  }, []);

  // Apply theme attribute on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', theme);
    }
    localStorage.setItem('checklist-theme', theme);
  }, [theme]);

  const cycleTheme = () => {
    setTheme((t) => (t === 'auto' ? 'dark' : t === 'dark' ? 'light' : 'auto'));
  };

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2200);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchChecklist();
      versionRef.current = data.version || 1;
      setPhases(data.phases || {});
      setDepartments(data.departments || []);
      setItems(data.items || []);
      setSyncState({ type: 'info', text: '' });
    } catch (err) {
      setSyncState({
        type: 'err',
        text: `Could not connect to backend API (${err.message}).`,
      });
    }
  }, []);

  // Real-time delta sync (safe against overwriting in-flight local edits)
  const runRealtimeSync = useCallback(async () => {
    if (syncingRef.current || document.visibilityState === 'hidden' || !navigator.onLine) return;
    syncingRef.current = true;
    try {
      const data = await syncChecklist(versionRef.current);
      if (data.version && data.version > versionRef.current) {
        versionRef.current = data.version;
      }
      if (data.changed) {
        setPhases(data.phases || {});
        setDepartments(data.departments || []);
        setItems((prev) => {
          if (pendingItemsRef.current.size === 0) return data.items || [];
          const localById = new Map(prev.map((it) => [it.itemId, it]));
          return (data.items || []).map((remote) =>
            pendingItemsRef.current.has(remote.itemId) && localById.has(remote.itemId)
              ? localById.get(remote.itemId)
              : remote
          );
        });
      }
      setSyncState((prev) => (prev.type === 'err' ? { type: 'info', text: '' } : prev));
    } catch {
      // Silent retry on transient network hiccup; explicit error shown on offline/mutations
    } finally {
      syncingRef.current = false;
    }
  }, []);

  useEffect(() => {
    loadData();

    // Cross-tab instant sync via BroadcastChannel
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('checklist-realtime-sync');
      channelRef.current = ch;
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'sync') {
          runRealtimeSync();
        }
      };
    }

    // Visibility-aware 3s real-time sync loop for multi-user updates on Vercel
    const intervalId = setInterval(runRealtimeSync, 3000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') runRealtimeSync();
    };
    const handleOnline = () => {
      setSyncState({ type: 'info', text: '' });
      runRealtimeSync();
    };
    const handleOffline = () => {
      setSyncState({ type: 'err', text: 'You are offline. Changes will sync once reconnected.' });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', runRealtimeSync);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', runRealtimeSync);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      channelRef.current?.close();
      Object.values(timersRef.current).forEach(clearTimeout);
      clearTimeout(toastTimerRef.current);
    };
  }, [loadData, runRealtimeSync]);

  // Reset to page 1 when filters or view change
  useEffect(() => {
    setPage(1);
  }, [view, query, filterStatus, filterOwner, filterPhase, colPageSize, phaseItemPageSize]);

  const persistUpdate = useCallback(
    (itemId, patch, immediate = false) => {
      pendingItemsRef.current.add(itemId);
      const run = async () => {
        try {
          const updated = await updateChecklistItem(itemId, patch);
          broadcastMutation(updated.version);
        } catch (err) {
          setSyncState({ type: 'err', text: `Failed to save change for ${itemId}: ${err.message}` });
        } finally {
          pendingItemsRef.current.delete(itemId);
        }
      };

      clearTimeout(timersRef.current[itemId]);
      if (immediate) {
        run();
      } else {
        timersRef.current[itemId] = setTimeout(run, 450);
      }
    },
    [broadcastMutation]
  );

  const handleToggleDone = useCallback(
    (itemId, done) => {
      setItems((prev) => prev.map((it) => (it.itemId === itemId ? { ...it, done } : it)));
      persistUpdate(itemId, { done }, true);
    },
    [persistUpdate]
  );

  const handleFieldChange = useCallback(
    (itemId, field, value) => {
      setItems((prev) => prev.map((it) => (it.itemId === itemId ? { ...it, [field]: value } : it)));
      persistUpdate(itemId, { [field]: value }, field === 'owner');
    },
    [persistUpdate]
  );

  const handleAddColumn = useCallback(
    async (payload) => {
      const created = await createDepartment(payload);
      setDepartments((prev) => [...prev, created]);
      broadcastMutation(created.version);
      showToast(`Column "${created.name}" added`);
    },
    [showToast, broadcastMutation]
  );

  const handleRemoveColumn = useCallback(
    async (dept) => {
      const count = items.filter((i) => i.departmentId === dept.id).length;
      const confirmed = window.confirm(
        `Remove "${dept.name}" column${count ? ` and its ${count} item(s)` : ''}?`
      );
      if (!confirmed) return;
      try {
        const res = await deleteDepartment(dept.id);
        setDepartments((prev) => prev.filter((d) => d.id !== dept.id));
        setItems((prev) => prev.filter((i) => i.departmentId !== dept.id));
        broadcastMutation(res.version);
        showToast(`Column "${dept.name}" removed`);
      } catch (err) {
        showToast(`Remove failed: ${err.message}`);
      }
    },
    [items, showToast, broadcastMutation]
  );

  const handleAddSubhead = useCallback(
    async (deptId, subhead) => {
      try {
        const updated = await addDepartmentSubhead(deptId, subhead);
        setDepartments((prev) => prev.map((d) => (d.id === deptId ? updated : d)));
        broadcastMutation(updated.version);
        showToast(`Subhead "${subhead}" added`);
      } catch (err) {
        showToast(`Failed: ${err.message}`);
      }
    },
    [showToast, broadcastMutation]
  );

  const handleRemoveSubhead = useCallback(
    async (deptId, subhead) => {
      const confirmed = window.confirm(
        `Remove subhead "${subhead}"? Items under it will remain in the column grouped by phase.`
      );
      if (!confirmed) return;
      try {
        const updated = await removeDepartmentSubhead(deptId, subhead);
        setDepartments((prev) => prev.map((d) => (d.id === deptId ? updated : d)));
        setItems((prev) =>
          prev.map((i) =>
            i.departmentId === deptId && i.subhead === subhead ? { ...i, subhead: '' } : i
          )
        );
        broadcastMutation(updated.version);
        showToast(`Subhead "${subhead}" removed`);
      } catch (err) {
        showToast(`Failed: ${err.message}`);
      }
    },
    [showToast, broadcastMutation]
  );

  const handleOpenAddItem = useCallback((departmentId = '', subhead = '', phase = 1) => {
    setAddItemDefaults({ departmentId, subhead, phase: phase || 1 });
  }, []);

  const handleAddItem = useCallback(
    async (payload) => {
      const created = await createChecklistItem(payload);
      setItems((prev) =>
        [...prev, created].sort(
          (a, b) => a.departmentOrder - b.departmentOrder || a.phase - b.phase || a.order - b.order
        )
      );
      if (created.subhead) {
        setDepartments((prev) =>
          prev.map((d) =>
            d.id === created.departmentId && !(d.subheads || []).includes(created.subhead)
              ? { ...d, subheads: [...(d.subheads || []), created.subhead] }
              : d
          )
        );
      }
      broadcastMutation(created.version);
      showToast('Checklist item added');
    },
    [showToast, broadcastMutation]
  );

  const handleDeleteItem = useCallback(
    async (item) => {
      const confirmed = window.confirm(`Delete item "${item.text}"?`);
      if (!confirmed) return;
      try {
        const res = await deleteChecklistItem(item.itemId);
        setItems((prev) => prev.filter((it) => it.itemId !== item.itemId));
        broadcastMutation(res.version);
        showToast('Item deleted');
      } catch (err) {
        showToast(`Delete failed: ${err.message}`);
      }
    },
    [showToast, broadcastMutation]
  );

  const handleDeleteGroup = useCallback(
    async ({ departmentId, phase, subhead, label, count }) => {
      const confirmed = window.confirm(`Delete all ${count} item(s) in "${label}"?`);
      if (!confirmed) return;
      try {
        const res = await deleteChecklistGroup({ departmentId, phase, subhead });
        setItems((prev) =>
          prev.filter((it) => {
            if (departmentId && it.departmentId !== departmentId) return true;
            if (phase !== undefined && phase !== null && it.phase !== Number(phase)) return true;
            if (subhead && it.subhead !== subhead) return true;
            return false;
          })
        );
        broadcastMutation(res.version);
        showToast(`Deleted "${label}"`);
      } catch (err) {
        showToast(`Delete failed: ${err.message}`);
      }
    },
    [showToast, broadcastMutation]
  );

  const hasActiveFilter = Boolean(
    query.trim() || filterPhase || filterStatus !== 'all' || filterOwner !== 'all'
  );

  const matchesFilter = useCallback(
    (item) => {
      const q = query.trim().toLowerCase();
      if (q) {
        const hay = `${item.text} ${item.departmentName} ${item.subhead || ''} ${item.owner || ''} ${item.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterPhase && item.phase !== filterPhase) return false;
      if (filterStatus === 'open' && item.done) return false;
      if (filterStatus === 'done' && !item.done) return false;
      if (filterStatus === 'new' && !item.isNewItem) return false;
      if (filterStatus === 'old' && item.isNewItem) return false;
      if (filterOwner === 'unassigned' && item.owner) return false;
      if (filterOwner !== 'all' && filterOwner !== 'unassigned' && item.owner !== filterOwner) return false;
      return true;
    },
    [query, filterPhase, filterStatus, filterOwner]
  );

  const filteredItems = useMemo(() => items.filter(matchesFilter), [items, matchesFilter]);
  const overall = useMemo(() => calcProgress(items), [items]);
  const newCount = useMemo(() => items.filter((i) => i.isNewItem).length, [items]);

  const departmentViews = useMemo(() => {
    return departments
      .map((dept) => {
        const deptAll = items.filter((i) => i.departmentId === dept.id);
        const filtered = deptAll.filter(matchesFilter);
        if (hasActiveFilter && filtered.length === 0) return null;
        const groups = buildDepartmentGroups(dept, filtered, phases, !hasActiveFilter);
        return { key: dept.id, dept, title: dept.name, subtitle: null, allItems: deptAll, groups };
      })
      .filter(Boolean);
  }, [departments, items, phases, matchesFilter, hasActiveFilter]);

  // Paginated department columns / sections (used in 'C' and 'D' views)
  const deptTotalPages = colPageSize === 0 ? 1 : Math.max(1, Math.ceil(departmentViews.length / colPageSize));
  const safeDeptPage = Math.min(page, deptTotalPages);
  const paginatedDepartments = useMemo(() => {
    if (colPageSize === 0) return departmentViews;
    const start = (safeDeptPage - 1) * colPageSize;
    return departmentViews.slice(start, start + colPageSize);
  }, [departmentViews, colPageSize, safeDeptPage]);

  // Paginated items for 'P' (By phase) view
  const phaseTotalPages =
    phaseItemPageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredItems.length / phaseItemPageSize));
  const safePhasePage = Math.min(page, phaseTotalPages);

  const paginatedPhaseSections = useMemo(() => {
    const pageSlice =
      phaseItemPageSize === 0
        ? filteredItems
        : filteredItems.slice((safePhasePage - 1) * phaseItemPageSize, safePhasePage * phaseItemPageSize);

    return [1, 2, 3, 4, 5]
      .map((p) => {
        const phaseAll = items.filter((i) => i.phase === p);
        const sliceForPhase = pageSlice.filter((i) => i.phase === p);
        if (!sliceForPhase.length) return null;

        const groups = [];
        let lastDept = null;
        sliceForPhase.forEach((item) => {
          if (item.departmentId !== lastDept) {
            lastDept = item.departmentId;
            groups.push({
              key: `p${p}-${item.departmentId}`,
              departmentId: item.departmentId,
              label: item.departmentName,
              items: [],
            });
          }
          groups[groups.length - 1].items.push(item);
        });

        const ph = phases[p];
        return {
          key: ph ? ph.title : `Phase ${p}`,
          phaseId: p,
          title: ph ? ph.title : `Phase ${p}`,
          subtitle: ph ? ph.timeframe : '',
          allItems: phaseAll,
          groups,
        };
      })
      .filter(Boolean);
  }, [filteredItems, items, phases, phaseItemPageSize, safePhasePage]);

  const handlePageChange = useCallback((nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleShut = useCallback((key) => {
    setShutMap((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleCollapseAll = () => {
    const next = !allShut;
    setAllShut(next);
    const list = view === 'P' ? paginatedPhaseSections : paginatedDepartments;
    const updated = {};
    list.forEach((s) => {
      updated[s.key] = next;
    });
    setShutMap(updated);
  };

  const handleCopyReport = async () => {
    let report = `PROJECT LAUNCH STATUS - ${new Date().toDateString()}\n`;
    report += `Overall: ${overall.done}/${overall.total} (${overall.pct}%)\n\n`;

    departments.forEach((d) => {
      const p = calcProgress(items.filter((i) => i.departmentId === d.id));
      report += `${d.name}: ${p.done}/${p.total} (${p.pct}%)\n`;
    });

    report += '\nOPEN ITEMS WITH OWNER / NOTE\n';
    items.forEach((i) => {
      if (!i.done && (i.owner || i.note || i.dueDate)) {
        report += `- [${i.departmentName}${i.subhead ? ` / ${i.subhead}` : ''}] ${i.text} | Owner: ${i.owner || '-'}${i.dueDate ? ` | Due: ${i.dueDate}` : ''
          }${i.note ? ` | ${i.note}` : ''}\n`;
      }
    });

    setReportText(report);
    try {
      await navigator.clipboard.writeText(report);
      setShowReportBox(false);
      showToast('Status report copied');
    } catch {
      setShowReportBox(true);
      showToast('Copy the report from the box below');
    }
  };

  const resetFilters = () => {
    setQuery('');
    setFilterStatus('all');
    setFilterOwner('all');
    setFilterPhase(0);
  };

  const phaseChips = useMemo(() => {
    const chips = [{ id: 0, label: 'All phases' }];
    [1, 2, 3, 4, 5].forEach((p) => {
      const ph = phases[p];
      if (ph) {
        chips.push({
          id: p,
          label: `${ph.title.replace(/^Phase \d: /, `P${p} `)} (${ph.timeframe})`,
        });
      }
    });
    return chips;
  }, [phases]);

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    (filterStatus !== 'all' ? 1 : 0) +
    (filterOwner !== 'all' ? 1 : 0) +
    (filterPhase ? 1 : 0);

  return (
    <>
      <header className="app-header">
        <div className="wrap">
          <div className="brand-row">
            <div>
              <h1>Project Launch Checklist</h1>
              <p className="sub">
                Department columns, custom subheads &amp; phase readiness tracker
              </p>
            </div>

            <div className="brand-actions">
              <button
                type="button"
                className="b icon-btn"
                onClick={cycleTheme}
                title={`Theme: ${theme}`}
              >
                {theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'Auto'}
              </button>
              <button
                type="button"
                className="b mobile-filter-toggle"
                onClick={() => setMobileFiltersOpen((v) => !v)}
              >
                Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
              </button>
              <button
                type="button"
                className="b primary"
                onClick={() => setShowAddColumnModal(true)}
              >
                + Column
              </button>
              <button
                type="button"
                className="b"
                onClick={() => handleOpenAddItem(departments[0]?.id || '', '')}
              >
                + Item
              </button>
            </div>
          </div>

          <div className="kpi-strip">
            <div className="kpi-progress">
              <div className="kpi-progress-top">
                <strong className="kpi-pct">{overall.pct}%</strong>
                <span className="kpi-sub">
                  {overall.done} / {overall.total} completed
                </span>
              </div>
              <div className="bar">
                <i style={{ width: `${overall.pct}%` }} />
              </div>
            </div>

            <div className="kpi-pills">
              <div className="kpi-pill">
                <small>Columns</small>
                <b>{departments.length}</b>
              </div>
              <div className="kpi-pill">
                <small>Original</small>
                <b>{overall.total - newCount}</b>
              </div>
              <div className="kpi-pill">
                <small>NEW</small>
                <b>{newCount}</b>
              </div>
              <div className="kpi-pill">
                <small>Matching</small>
                <b>{filteredItems.length}</b>
              </div>
            </div>
          </div>

          <div className={`controls-panel${mobileFiltersOpen ? ' open' : ''}`}>
            <div className="ctl">
              <div className="tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'C'}
                  className={view === 'C' ? 'on' : ''}
                  onClick={() => setView('C')}
                >
                  Columns
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'D'}
                  className={view === 'D' ? 'on' : ''}
                  onClick={() => setView('D')}
                >
                  By department
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === 'P'}
                  className={view === 'P' ? 'on' : ''}
                  onClick={() => setView('P')}
                >
                  By phase
                </button>
              </div>

              <div className="search-wrap">
                <input
                  type="search"
                  placeholder="Search items, subheads, owners..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                )}
              </div>

              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="all">All items</option>
                <option value="open">Open only</option>
                <option value="done">Done only</option>
                <option value="new">New suggestions only</option>
                <option value="old">Original items only</option>
              </select>

              <select value={filterOwner} onChange={(e) => setFilterOwner(e.target.value)}>
                <option value="all">All owners</option>
                {OWNERS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                <option value="unassigned">Unassigned</option>
              </select>

              {view !== 'C' && (
                <button type="button" className="b" onClick={handleCollapseAll}>
                  {allShut ? 'Expand all' : 'Collapse all'}
                </button>
              )}

              <button type="button" className="b" onClick={handleCopyReport}>
                Copy report
              </button>

              {hasActiveFilter && (
                <button type="button" className="b ghost" onClick={resetFilters}>
                  Reset filters
                </button>
              )}
            </div>

            <div className="chips">
              {phaseChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  className={`chip${filterPhase === chip.id ? ' on' : ''}`}
                  onClick={() => setFilterPhase(chip.id)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className={view === 'C' ? 'board-main' : ''}>
            {
              syncState.type === 'err' && (
                <div className="note err">
                  <span>{syncState.text}</span>
                  <button type="button" className="b" onClick={loadData}>
                    Retry
                  </button>
          </div>
        )}

        {/* Top Pagination Bar */}
        {view !== 'P' ? (
          <PaginationBar
            page={safeDeptPage}
            totalPages={deptTotalPages}
            totalCount={departmentViews.length}
            pageSize={colPageSize}
            pageSizeOptions={[3, 4, 6, 8, 12, 0]}
            unitLabel={view === 'C' ? 'columns' : 'departments'}
            onPageChange={handlePageChange}
            onPageSizeChange={setColPageSize}
          />
        ) : (
          <PaginationBar
            page={safePhasePage}
            totalPages={phaseTotalPages}
            totalCount={filteredItems.length}
            pageSize={phaseItemPageSize}
            pageSizeOptions={[25, 50, 100, 0]}
            unitLabel="items"
            onPageChange={handlePageChange}
            onPageSizeChange={setPhaseItemPageSize}
          />
        )}

        {view === 'C' ? (
          <div className="board-grid">
            {paginatedDepartments.length === 0 ? (
              <div className="empty full-span">
                No columns or items match these filters.
                {hasActiveFilter && (
                  <div style={{ marginTop: 10 }}>
                    <button type="button" className="b" onClick={resetFilters}>
                      Clear filters
                    </button>
                  </div>
                )}
              </div>
            ) : (
              paginatedDepartments.map((sec) => (
                <DepartmentColumn
                  key={sec.key}
                  dept={sec.dept}
                  allItems={sec.allItems}
                  groups={sec.groups}
                  onRemoveColumn={handleRemoveColumn}
                  onAddSubhead={handleAddSubhead}
                  onRemoveSubhead={handleRemoveSubhead}
                  onDeleteGroup={handleDeleteGroup}
                  onOpenAddItem={handleOpenAddItem}
                  onToggleDone={handleToggleDone}
                  onFieldChange={handleFieldChange}
                  onDeleteItem={handleDeleteItem}
                />
              ))
            )}
            <button
              type="button"
              className="add-col-card"
              onClick={() => setShowAddColumnModal(true)}
            >
              <span>+ Add New Column</span>
              <small>Sales, Civil, Purchase, etc.</small>
            </button>
          </div>
        ) : view === 'D' ? (
          <div>
            {paginatedDepartments.length === 0 ? (
              <div className="empty">No departments or items match these filters.</div>
            ) : (
              paginatedDepartments.map((sec) => (
                <ChecklistSection
                  key={sec.key}
                  sectionKey={sec.key}
                  dept={sec.dept}
                  title={sec.title}
                  subtitle={sec.subtitle}
                  allItems={sec.allItems}
                  groups={sec.groups}
                  isShut={Boolean(shutMap[sec.key])}
                  onToggleShut={handleToggleShut}
                  onRemoveColumn={handleRemoveColumn}
                  onAddSubhead={handleAddSubhead}
                  onRemoveSubhead={handleRemoveSubhead}
                  onDeleteGroup={handleDeleteGroup}
                  onOpenAddItem={handleOpenAddItem}
                  onToggleDone={handleToggleDone}
                  onFieldChange={handleFieldChange}
                  onDelete={handleDeleteItem}
                />
              ))
            )}
          </div>
        ) : (
          <div>
            {paginatedPhaseSections.length === 0 ? (
              <div className="empty">No items match these filters.</div>
            ) : (
              paginatedPhaseSections.map((sec) => (
                <ChecklistSection
                  key={sec.key}
                  sectionKey={sec.key}
                  dept={null}
                  phaseId={sec.phaseId}
                  title={sec.title}
                  subtitle={sec.subtitle}
                  allItems={sec.allItems}
                  groups={sec.groups}
                  isShut={Boolean(shutMap[sec.key])}
                  onToggleShut={handleToggleShut}
                  onDeleteGroup={handleDeleteGroup}
                  onToggleDone={handleToggleDone}
                  onFieldChange={handleFieldChange}
                  onDelete={handleDeleteItem}
                />
              ))
            )}
          </div>
        )}

        {/* Bottom Pagination Bar */}
        {view !== 'P' ? (
          <PaginationBar
            page={safeDeptPage}
            totalPages={deptTotalPages}
            totalCount={departmentViews.length}
            pageSize={colPageSize}
            pageSizeOptions={[3, 4, 6, 8, 12, 0]}
            unitLabel={view === 'C' ? 'columns' : 'departments'}
            onPageChange={handlePageChange}
            onPageSizeChange={setColPageSize}
          />
        ) : (
          <PaginationBar
            page={safePhasePage}
            totalPages={phaseTotalPages}
            totalCount={filteredItems.length}
            pageSize={phaseItemPageSize}
            pageSizeOptions={[25, 50, 100, 0]}
            unitLabel="items"
            onPageChange={handlePageChange}
            onPageSizeChange={setPhaseItemPageSize}
          />
        )}

        {showReportBox && (
          <textarea
            className="rep"
            readOnly
            value={reportText}
            onFocus={(e) => e.target.select()}
          />
        )}
      </main>

      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}

      {showAddColumnModal && (
        <AddColumnModal
          onClose={() => setShowAddColumnModal(false)}
          onAdd={handleAddColumn}
        />
      )}

      {addItemDefaults && (
        <AddItemModal
          departments={departments}
          phases={phases}
          defaults={addItemDefaults}
          onClose={() => setAddItemDefaults(null)}
          onAdd={handleAddItem}
        />
      )}
    </>
  );
}
