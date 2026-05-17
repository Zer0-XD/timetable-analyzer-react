import { useMemo, useState } from 'react';
import { School, Search, ChevronRight, X, AlertTriangle } from 'lucide-react';
import PeriodGrid from './PeriodGrid';

export default function ClassView({ slots, classes, days, conflicts }) {
  const [selected, setSelected] = useState(null);
  const [search,   setSearch]   = useState('');
  const [showList, setShowList] = useState(true);

  const filtered = useMemo(() =>
    classes.filter((c) => c.toLowerCase().includes(search.toLowerCase())),
    [classes, search]
  );

  // classCode → Set of "day|periodNum" strings that are conflicted
  const classConflictSlots = useMemo(() => {
    const map = {};
    if (!conflicts?.classConflicts) return map;
    conflicts.classConflicts.forEach(({ group }) => {
      group.forEach((slot) => {
        const code = slot.classCode?.toUpperCase();
        if (!code) return;
        if (!map[code]) map[code] = new Set();
        map[code].add(`${slot.day}|${slot.periodNum}`);
      });
    });
    return map;
  }, [conflicts]);

  const schedule = useMemo(() => {
    if (!selected) return {};
    const result = {};
    days.forEach((day) => {
      const daySlots = slots.filter(
        (s) => s.day === day && s.classCode?.toUpperCase() === selected && !s.isFree
      );
      result[day] = Array.from({ length: 8 }, (_, i) => {
        const p = i + 1;
        const match = daySlots.find((s) => s.periodNum === p);
        return match
          ? { periodNum: p, isFree: false, subject: match.subject, classCode: match.classCode, teacher: match.teacher, raw: match.raw }
          : { periodNum: p, isFree: true, raw: '' };
      });
    });
    return result;
  }, [selected, slots, days]);

  // Set of "day|periodNum" for the selected class
  const selectedConflictSlots = selected ? (classConflictSlots[selected] || new Set()) : new Set();

  const handleSelect = (cls) => {
    setSelected(cls);
    setShowList(false);
  };

  return (
    <div className="split-view">
      <div className={`list-panel ${!showList ? 'list-hidden' : ''}`}>
        <div className="list-search">
          <div className="list-search-inner">
            <Search size={14} />
            <input
              placeholder="Search classes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && <button onClick={() => setSearch('')}><X size={13} /></button>}
          </div>
        </div>
        <div className="list-items">
          {filtered.map((cls) => {
            const hasConflict = !!classConflictSlots[cls];
            return (
              <button
                key={cls}
                className={`list-item ${selected === cls ? 'active' : ''} ${hasConflict ? 'list-item-conflict' : ''}`}
                onClick={() => handleSelect(cls)}
              >
                <div className={`li-avatar li-avatar-class ${hasConflict ? 'li-avatar-conflict' : ''}`}>
                  {hasConflict ? <AlertTriangle size={14} /> : <School size={14} />}
                </div>
                <div className="li-info">
                  <span className="li-name">Class {cls}</span>
                </div>
                <ChevronRight size={14} className="li-arrow" />
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="list-empty">
              <School size={28} />
              <p>No classes found</p>
            </div>
          )}
        </div>
      </div>

      <div className={`detail-panel ${showList && !selected ? 'detail-hidden' : ''}`}>
        {selected ? (
          <>
            <div className="detail-header">
              <button className="back-btn show-mobile-btn" onClick={() => { setShowList(true); setSelected(null); }}>
                <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /> Back
              </button>
              <div className="detail-title">
                <div className="detail-avatar li-avatar-class">
                  <School size={18} />
                </div>
                <div>
                  <h2>Class {selected}</h2>
                  <span className="detail-sub">Full week timetable</span>
                </div>
              </div>
            </div>
            <PeriodGrid schedule={schedule} days={days} mode="class" conflictSlots={selectedConflictSlots} allSlots={slots} />
          </>
        ) : (
          <div className="detail-placeholder">
            <div className="detail-placeholder-icon"><School size={28} /></div>
            <p>Select a class to view its timetable</p>
          </div>
        )}
      </div>
    </div>
  );
}
