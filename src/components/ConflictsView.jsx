import { AlertTriangle, CheckCircle2, User, School, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

function ConflictCard({ conflict }) {
  const [open, setOpen] = useState(false);
  const { type, group } = conflict;
  const first = group[0];
  const isTeacher = type === 'teacher';
  const Icon   = isTeacher ? User : School;
  const entity = isTeacher ? first.teacher : first.classCode;

  return (
    <div className={`conflict-card ${type}`}>
      <button className="conflict-card-header" onClick={() => setOpen((o) => !o)}>
        <div className={`cc-icon-wrap ${type}`}>
          <Icon size={14} />
        </div>
        <div className="cc-info">
          <span className="cc-entity">{isTeacher ? entity : `Class ${entity}`}</span>
          <span className="cc-meta">{first.day} · Period {first.periodNum}</span>
        </div>
        <span className="cc-badge">{group.length}×</span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {open && (
        <div className="conflict-body">
          {group.map((slot, i) => (
            <div key={i} className="conflict-slot-row">
              <div className="csr-period">P{slot.periodNum}</div>
              <div className="csr-details">
                {slot.subject && <span className="csr-subject">{slot.subject}</span>}
                {slot.classCode && <span className="csr-class">{slot.classCode}</span>}
                <span className="csr-teacher">{slot.teacher}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ConflictsView({ conflicts }) {
  const { teacherConflicts, classConflicts, total } = conflicts;

  if (total === 0) {
    return (
      <div className="no-conflicts">
        <div className="nc-icon"><CheckCircle2 size={44} /></div>
        <h3>All clear!</h3>
        <p>No scheduling conflicts found across the entire week.</p>
      </div>
    );
  }

  return (
    <div className="conflicts-view">
      <div className="conflicts-banner">
        <div className="cb-icon"><AlertTriangle size={18} /></div>
        <div>
          <strong>{total} conflict{total !== 1 ? 's' : ''} found</strong>
          <span>
            {teacherConflicts.length > 0 && ` ${teacherConflicts.length} teacher`}
            {classConflicts.length > 0 && ` · ${classConflicts.length} class`}
          </span>
        </div>
      </div>

      {teacherConflicts.length > 0 && (
        <section className="conflict-section">
          <div className="conflict-section-label">
            <User size={13} /> Teacher conflicts
          </div>
          {teacherConflicts.map((c, i) => <ConflictCard key={i} conflict={c} />)}
        </section>
      )}

      {classConflicts.length > 0 && (
        <section className="conflict-section">
          <div className="conflict-section-label">
            <School size={13} /> Class conflicts
          </div>
          {classConflicts.map((c, i) => <ConflictCard key={i} conflict={c} />)}
        </section>
      )}
    </div>
  );
}
