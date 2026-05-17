import { useRef, useState } from 'react';
import { UploadCloud, FileSpreadsheet } from 'lucide-react';

export default function FileUpload({ onFile, onError }) {
  const inputRef = useRef();
  const [drag, setDrag] = useState(false);

  const handle = (file) => {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls'].includes(ext)) {
      onError('Please upload an Excel file (.xlsx or .xls)');
      return;
    }
    onFile(file);
  };

  return (
    <div
      className={`upload-zone ${drag ? 'drag-over' : ''}`}
      onClick={() => inputRef.current.click()}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files[0]); }}
      role="button" tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && inputRef.current.click()}
    >
      <input ref={inputRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }}
        onChange={(e) => handle(e.target.files[0])} />
      <div className="upload-icon">
        {drag ? <UploadCloud size={36} /> : <FileSpreadsheet size={36} />}
      </div>
      <p className="upload-title">{drag ? 'Drop to upload' : 'Upload Timetable'}</p>
      <p className="upload-sub">Tap to browse · .xlsx / .xls</p>
      <div className="upload-btn">
        <UploadCloud size={15} /> Choose file
      </div>
    </div>
  );
}
