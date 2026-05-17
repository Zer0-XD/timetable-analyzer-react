import { useState, useMemo } from 'react';
import { CalendarDays, User, School, AlertTriangle, RotateCcw, FileSpreadsheet, Upload } from 'lucide-react';
import FileUpload from './components/FileUpload';
import TeacherView from './components/TeacherView';
import ClassView from './components/ClassView';
import ConflictsView from './components/ConflictsView';
import { parseExcelFile, buildSchedule, findConflicts, getTeachers, getClasses, getDays } from './utils/excelParser';
import './App.css';

const TABS = [
  { id: 'teacher',   label: 'Teachers',  icon: User },
  { id: 'class',     label: 'Classes',   icon: School },
  { id: 'conflicts', label: 'Conflicts', icon: AlertTriangle },
];

export default function App() {
  const [sheets,  setSheets]  = useState(null);
  const [fileName,setFileName]= useState('');
  const [tab,     setTab]     = useState('teacher');
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const days      = useMemo(() => sheets ? getDays(sheets)       : [], [sheets]);
  const teachers  = useMemo(() => sheets ? getTeachers(sheets)   : [], [sheets]);
  const slots     = useMemo(() => sheets ? buildSchedule(sheets) : [], [sheets]);
  const classes   = useMemo(() => getClasses(slots),                   [slots]);
  const conflicts = useMemo(() => findConflicts(slots),                [slots]);

  const handleFile = async (file) => {
    setError(''); setLoading(true);
    try {
      const parsed = await parseExcelFile(file);
      setSheets(parsed);
      setFileName(file.name);
      setTab('teacher');
    } catch (e) {
      setError(e.message || 'Failed to parse file.');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => { setSheets(null); setFileName(''); setError(''); };

  return (
    <div className="app">
      {/* ── Top header ── */}
      <header className="app-header">
        <div className="header-brand">
          <div className="header-brand-icon">
            <CalendarDays size={17} />
          </div>
          <span>Timetable</span>
        </div>

        {sheets && (
          <div className="header-right">
            <span className="header-filename">
              <FileSpreadsheet size={11} /> {fileName}
            </span>
            <button className="icon-btn" onClick={reset} title="Load new file">
              <RotateCcw size={16} />
            </button>
          </div>
        )}
      </header>

      {/* ── Content ── */}
      <main className="app-main">
        {/* Error toast */}
        {error && (
          <div className="error-toast">
            <AlertTriangle size={14} />
            <span>{error}</span>
            <button onClick={() => setError('')}>✕</button>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="loading-screen">
            <div className="spinner" />
            <p className="loading-label">Parsing timetable…</p>
          </div>
        )}

        {/* Landing */}
        {!sheets && !loading && (
          <div className="landing">
            <div className="landing-hero">
              <div className="landing-icon-wrap">
                <CalendarDays size={36} />
              </div>
              <h1>Timetable Analyzer</h1>
              <p>Upload your school's Excel timetable. View teacher &amp; class schedules, and detect conflicts instantly.</p>
            </div>

            <FileUpload onFile={handleFile} onError={setError} />

            <div className="feature-pills">
              <div className="fpill"><User size={13} /> Teacher view</div>
              <div className="fpill"><School size={13} /> Class view</div>
              <div className="fpill"><AlertTriangle size={13} /> Conflict detection</div>
            </div>

            <div className="format-card">
              <p className="format-title">Expected Excel format</p>
              <ul className="format-list">
                <li>Each sheet = one day (Monday, Tuesday…)</li>
                <li>Columns: Teacher Name · Assigned Class · Periods 1–8</li>
                <li>Period cells: <em>"Urdu 7A"</em> or <em>"Islamic Studies 8B"</em></li>
                <li>Free periods: <em>"—"</em> or blank</li>
              </ul>
            </div>
          </div>
        )}

        {/* Workspace */}
        {sheets && !loading && (
          <div className="workspace">
            {/* Stats strip */}
            <div className="stats-strip">
              <div className="stat-chip">
                <User size={12} />
                <span>{teachers.length}</span>
                <label>Teachers</label>
              </div>
              <div className="stat-chip">
                <School size={12} />
                <span>{classes.length}</span>
                <label>Classes</label>
              </div>
              <div className="stat-chip">
                <CalendarDays size={12} />
                <span>{days.length}</span>
                <label>Days</label>
              </div>
              {conflicts.total > 0 && (
                <div className="stat-chip stat-chip-warn" onClick={() => setTab('conflicts')}>
                  <AlertTriangle size={12} />
                  <span>{conflicts.total}</span>
                  <label>Conflicts</label>
                </div>
              )}

              {/* Desktop-only tab switcher (hidden on mobile via CSS) */}
              <div className="desktop-tabs">
                {TABS.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    className={`desktop-tab ${tab === id ? 'active' : ''}`}
                    onClick={() => setTab(id)}
                  >
                    <Icon size={13} />
                    {label}
                    {id === 'conflicts' && conflicts.total > 0 && (
                      <span className="dtab-badge">{conflicts.total}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab content */}
            <div className="tab-content">
              {tab === 'teacher'   && <TeacherView sheets={sheets} teachers={teachers} days={days} />}
              {tab === 'class'     && <ClassView slots={slots} classes={classes} days={days} conflicts={conflicts} />}
              {tab === 'conflicts' && <ConflictsView conflicts={conflicts} />}
            </div>
          </div>
        )}
      </main>

      {/* ── Bottom nav (only when data loaded) ── */}
      {sheets && (
        <nav className="bottom-nav">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`bnav-btn ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              <div className="bnav-icon">
                <Icon size={20} />
                {id === 'conflicts' && conflicts.total > 0 && (
                  <span className="bnav-badge">{conflicts.total}</span>
                )}
              </div>
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
