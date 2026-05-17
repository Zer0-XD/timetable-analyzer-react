import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';

const PERIOD_NUMS = [1, 2, 3, 4, 5, 6, 7, 8];

const SUBJECT_COLORS = [
  '#4361ee', '#e63946', '#2a9d8f', '#e9c46a', '#f4a261',
  '#6a4c93', '#1982c4', '#8ac926', '#ff595e', '#6a0572',
];
const colorCache = {};
function subjectColor(subject) {
  if (!subject) return '#94a3b8';
  const key = subject.toLowerCase().trim();
  if (!colorCache[key]) {
    let hash = 0;
    for (let i = 0; i < key.length; i++) hash = key.charCodeAt(i) + ((hash << 5) - hash);
    colorCache[key] = SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length];
  }
  return colorCache[key];
}

// Returns other teachers assigned to the same class+day+period
function getConflictingTeachers(allSlots, day, periodNum, classCode, excludeTeacher) {
  if (!allSlots || !classCode) return [];
  return allSlots
    .filter((s) =>
      s.day === day &&
      s.periodNum === periodNum &&
      !s.isFree &&
      s.classCode?.toUpperCase() === classCode.toUpperCase() &&
      s.teacher !== excludeTeacher
    )
    .map((s) => s.teacher)
    .filter((v, i, a) => a.indexOf(v) === i);
}

// Mobile card view
function MobilePeriodView({ schedule, days, mode, conflictSlots, allSlots }) {
  const [activeDay, setActiveDay] = useState(days[0] || '');
  const periods = schedule[activeDay] || [];

  return (
    <div className="mobile-period-view">
      <div className="day-pills">
        {days.map((day) => {
          const dayHasConflict = conflictSlots && PERIOD_NUMS.some((p) => conflictSlots.has(`${day}|${p}`));
          return (
            <button
              key={day}
              className={`day-pill ${activeDay === day ? 'active' : ''} ${dayHasConflict ? 'day-pill-conflict' : ''}`}
              onClick={() => setActiveDay(day)}
            >
              {day}
              {dayHasConflict && <AlertTriangle size={11} className="day-pill-warn-icon" />}
            </button>
          );
        })}
      </div>

      <div className="period-cards">
        {PERIOD_NUMS.map((p) => {
          const period      = periods.find((x) => x.periodNum === p);
          const isFree      = !period || period.isFree;
          const color       = isFree ? null : subjectColor(period.subject);
          const isConflict  = conflictSlots?.has(`${activeDay}|${p}`);
          const others      = isConflict ? getConflictingTeachers(allSlots, activeDay, p, period?.classCode, period?.teacher) : [];
          return (
            <div key={p} className={`period-card ${isFree ? 'period-free' : ''} ${isConflict ? 'period-card-conflict' : ''}`}>
              <div className="period-card-num" style={color ? { background: color } : {}}>
                {p}
              </div>
              <div className="period-card-body">
                {isFree ? (
                  <span className="period-free-text">Free Period</span>
                ) : (
                  <>
                    <span className="period-subject">{period.subject || period.raw}</span>
                    {mode === 'teacher' && period.classCode && (
                      <span className="period-badge" style={{ background: color + '22', color }}>
                        {period.classCode}
                      </span>
                    )}
                    {mode === 'class' && period.teacher && (
                      <span className="period-teacher">{period.teacher}</span>
                    )}
                    {isConflict && others.length > 0 && (
                      <span className="period-conflict-text">
                        <AlertTriangle size={11} />
                        Also assigned: {others.join(', ')}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Desktop table view
function DesktopPeriodView({ schedule, days, mode, conflictSlots, allSlots }) {
  return (
    <div className="desktop-period-wrap">
      <table className="period-grid">
        <thead>
          <tr>
            <th className="pg-corner">P</th>
            {days.map((day) => {
              const dayHasConflict = conflictSlots && PERIOD_NUMS.some((p) => conflictSlots.has(`${day}|${p}`));
              return (
                <th key={day} className={dayHasConflict ? 'pg-day-conflict' : ''}>
                  <span className="pg-day-label">{day}</span>
                  {dayHasConflict && <AlertTriangle size={11} className="pg-day-warn-icon" />}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {PERIOD_NUMS.map((p) => (
            <tr key={p}>
              <td className="pg-period-num-cell">
                <span className="pg-pnum">{p}</span>
              </td>
              {days.map((day) => {
                const periods     = schedule[day] || [];
                const period      = periods.find((x) => x.periodNum === p);
                const isFree      = !period || period.isFree;
                const color       = isFree ? null : subjectColor(period.subject);
                const isConflict  = conflictSlots?.has(`${day}|${p}`);
                const others      = isConflict ? getConflictingTeachers(allSlots, day, p, period?.classCode, period?.teacher) : [];
                return (
                  <td key={day} className={`pg-cell ${isFree ? 'pg-free' : 'pg-filled'} ${isConflict ? 'pg-cell-conflict' : ''}`}>
                    {isFree ? (
                      <span className="pg-dash">—</span>
                    ) : (
                      <div className="pg-entry" style={{ borderLeftColor: color }}>
                        <div className="pg-entry-top">
                          <span className="pg-subj">{period.subject || period.raw}</span>
                          {isConflict && <AlertTriangle size={12} className="pg-conflict-icon" />}
                        </div>
                        {mode === 'teacher' && period.classCode && (
                          <span className="pg-class" style={{ background: color + '22', color }}>
                            {period.classCode}
                          </span>
                        )}
                        {mode === 'class' && period.teacher && (
                          <span className="pg-teacher">{period.teacher}</span>
                        )}
                        {isConflict && others.length > 0 && (
                          <span className="pg-conflict-text">Also: {others.join(', ')}</span>
                        )}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PeriodGrid({ schedule, days, mode, conflictSlots, allSlots }) {
  if (!days.length) return <p className="empty-msg">No day data available.</p>;
  return (
    <>
      <div className="show-mobile">
        <MobilePeriodView schedule={schedule} days={days} mode={mode} conflictSlots={conflictSlots} allSlots={allSlots} />
      </div>
      <div className="show-desktop">
        <DesktopPeriodView schedule={schedule} days={days} mode={mode} conflictSlots={conflictSlots} allSlots={allSlots} />
      </div>
    </>
  );
}
