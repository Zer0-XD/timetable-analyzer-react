import { useMemo, useState } from 'react';
import { User, Search, ChevronRight, X } from 'lucide-react';
import PeriodGrid from './PeriodGrid';

export default function TeacherView({ sheets, teachers, days }) {
  const [selected, setSelected]   = useState(null);
  const [search,   setSearch]     = useState('');
  const [showList, setShowList]   = useState(true);

  const filtered = useMemo(() =>
    teachers.filter((t) => t.name.toLowerCase().includes(search.toLowerCase())),
    [teachers, search]
  );

  const schedule = useMemo(() => {
    if (!selected) return {};
    const result = {};
    days.forEach((day) => {
      const sheet = sheets[day];
      if (!sheet) return;
      const row = sheet.rows.find((r) => r.teacher.toLowerCase() === selected.name.toLowerCase());
      if (row) result[day] = row.periods;
    });
    return result;
  }, [selected, sheets, days]);

  const handleSelect = (teacher) => {
    setSelected(teacher);
    setShowList(false); // on mobile, hide list and show schedule
  };

  const handleBack = () => {
    setShowList(true);
    setSelected(null);
  };

  return (
    <div className="split-view">
      {/* List panel */}
      <div className={`list-panel ${!showList ? 'list-hidden' : ''}`}>
        <div className="list-search">
          <div className="list-search-inner">
            <Search size={14} />
            <input
              placeholder="Search teachers…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && <button onClick={() => setSearch('')}><X size={13} /></button>}
          </div>
        </div>
        <div className="list-items">
          {filtered.map((t) => (
            <button
              key={t.name}
              className={`list-item ${selected?.name === t.name ? 'active' : ''}`}
              onClick={() => handleSelect(t)}
            >
              <div className="li-avatar">
                <User size={14} />
              </div>
              <div className="li-info">
                <span className="li-name">{t.name}</span>
                {t.assignedClass && (
                  <span className="li-sub">Class {t.assignedClass}</span>
                )}
              </div>
              <ChevronRight size={14} className="li-arrow" />
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="list-empty">
              <User size={28} />
              <p>No teachers found</p>
            </div>
          )}
        </div>
      </div>

      {/* Detail panel */}
      <div className={`detail-panel ${showList && !selected ? 'detail-hidden' : ''}`}>
        {selected ? (
          <>
            <div className="detail-header">
              <button className="back-btn show-mobile-btn" onClick={handleBack}>
                <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} /> Back
              </button>
              <div className="detail-title">
                <div className="detail-avatar">
                  <User size={18} />
                </div>
                <div>
                  <h2>{selected.name}</h2>
                  {selected.assignedClass && (
                    <span className="detail-sub">Assigned Class: {selected.assignedClass}</span>
                  )}
                </div>
              </div>
            </div>
            <PeriodGrid schedule={schedule} days={days} mode="teacher" />
          </>
        ) : (
          <div className="detail-placeholder">
            <div className="detail-placeholder-icon"><User size={28} /></div>
            <p>Select a teacher to view their weekly schedule</p>
          </div>
        )}
      </div>
    </div>
  );
}
