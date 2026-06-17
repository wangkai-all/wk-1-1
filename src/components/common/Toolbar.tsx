import React, { useRef } from 'react';
import {
  Plus,
  Undo2,
  Redo2,
  Download,
  Upload,
  Calendar,
  Target,
  Users,
  BarChart3,
  ZoomIn,
  ZoomOut,
  Save,
  Image,
  FileJson,
  FileSpreadsheet,
} from 'lucide-react';
import { ViewType, TimelineScale } from '../../types';
import useProjectStore from '../../store/useProjectStore';
import { downloadJson, readJsonFile, JsonImportResult } from '../../io/json';
import { readCsvFile, downloadCsvTemplate } from '../../io/csv';
import { exportGanttImage } from '../../io/image';

interface ToolbarProps {
  selectedView: ViewType;
  onViewChange: (view: ViewType) => void;
  ganttContainerRef?: React.RefObject<HTMLElement | null>;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  selectedView,
  onViewChange,
  ganttContainerRef,
}) => {
  const {
    tasks,
    dependencies,
    resources,
    project,
    timelineConfig,
    canUndo,
    canRedo,
    undoName,
    redoName,
    setTimelineScale,
    addTask,
    addResource,
    undo,
    redo,
    setBaseline,
    toggleBaseline,
    showBaseline,
    setProjectData,
    error,
  } = useProjectStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const handleExportJson = () => {
    if (!project) return;
    downloadJson({ project, tasks, dependencies, resources });
  };

  const handleImportJson = async (file: File) => {
    const result: JsonImportResult = await readJsonFile(file);
    if (result.success && result.data) {
      setProjectData(result.data);
    } else {
      alert('Import failed: ' + result.errors.join(', '));
    }
  };

  const handleImportCsv = async (file: File) => {
    const result = await readCsvFile(file);
    if (result.success && result.data) {
      setProjectData(result.data);
      if (result.warnings.length > 0) {
        alert('Imported with warnings:\n' + result.warnings.join('\n'));
      }
    } else {
      alert('Import failed: ' + result.errors.join(', '));
    }
  };

  const handleExportImage = async () => {
    if (ganttContainerRef?.current && project) {
      await exportGanttImage(ganttContainerRef.current, project.name);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImportJson(file);
    }
    if (e.target) e.target.value = '';
  };

  const handleCsvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImportCsv(file);
    }
    if (e.target) e.target.value = '';
  };

  const scales: { value: TimelineScale; label: string }[] = [
    { value: 'day', label: '日' },
    { value: 'week', label: '周' },
    { value: 'month', label: '月' },
  ];

  return (
    <div className="h-14 bg-slate-800 border-b border-slate-700 flex items-center justify-between px-4">
      <div className="flex items-center gap-2">
        <button
          onClick={() => addTask({ name: 'New Task' })}
          className="flex items-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded text-sm transition-colors"
          title="添加任务 (Ctrl+N)"
        >
          <Plus size={16} />
          <span>添加任务</span>
        </button>

        <button
          onClick={() => addResource({ name: 'New Resource' })}
          className="flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded text-sm transition-colors"
          title="添加资源"
        >
          <Users size={16} />
        </button>

        <div className="w-px h-6 bg-slate-600 mx-2" />

        <button
          onClick={undo}
          disabled={!canUndo}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-700 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title={undoName ? `撤销: ${undoName} (Ctrl+Z)` : '撤销 (Ctrl+Z)'}
        >
          <Undo2 size={18} />
        </button>

        <button
          onClick={redo}
          disabled={!canRedo}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-700 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title={redoName ? `重做: ${redoName} (Ctrl+Y)` : '重做 (Ctrl+Y)'}
        >
          <Redo2 size={18} />
        </button>

        <div className="w-px h-6 bg-slate-600 mx-2" />

        <div className="flex items-center bg-slate-700 rounded overflow-hidden">
          {scales.map((s) => (
            <button
              key={s.value}
              onClick={() => setTimelineScale(s.value)}
              className={`px-3 py-1 text-sm transition-colors ${
                timelineConfig.scale === s.value
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-300 hover:bg-slate-600'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="w-px h-6 bg-slate-600 mx-2" />

        <button
          onClick={toggleBaseline}
          className={`flex items-center gap-1 px-3 py-1.5 rounded text-sm transition-colors ${
            showBaseline
              ? 'bg-amber-600 text-white'
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-white'
          }`}
          title="显示/隐藏基线对比"
        >
          <Target size={16} />
          <span>基线</span>
        </button>

        <button
          onClick={setBaseline}
          className="flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white rounded text-sm transition-colors"
          title="设置当前为基线"
        >
          <Save size={16} />
          <span>设置基线</span>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex bg-slate-700 rounded-lg overflow-hidden">
          <button
            onClick={() => onViewChange('gantt')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-sm transition-colors ${
              selectedView === 'gantt'
                ? 'bg-teal-600 text-white'
                : 'text-slate-300 hover:bg-slate-600'
            }`}
          >
            <BarChart3 size={16} />
            <span>甘特图</span>
          </button>
          <button
            onClick={() => onViewChange('resource')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-sm transition-colors ${
              selectedView === 'resource'
                ? 'bg-teal-600 text-white'
                : 'text-slate-300 hover:bg-slate-600'
            }`}
          >
            <Users size={16} />
            <span>资源视图</span>
          </button>
        </div>

        <div className="w-px h-6 bg-slate-600 mx-2" />

        <div className="relative group">
          <button className="flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white rounded text-sm transition-colors">
            <Download size={16} />
            <span>导出</span>
          </button>
          <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 min-w-[140px]">
            <button
              onClick={handleExportJson}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white rounded-t-lg transition-colors"
            >
              <FileJson size={14} />
              <span>JSON 文件</span>
            </button>
            <button
              onClick={handleExportImage}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white rounded-b-lg transition-colors"
            >
              <Image size={14} />
              <span>PNG 图片</span>
            </button>
          </div>
        </div>

        <div className="relative group">
          <button className="flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white rounded text-sm transition-colors">
            <Upload size={16} />
            <span>导入</span>
          </button>
          <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 min-w-[140px]">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white rounded-t-lg transition-colors"
            >
              <FileJson size={14} />
              <span>JSON 文件</span>
            </button>
            <button
              onClick={() => csvInputRef.current?.click()}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <FileSpreadsheet size={14} />
              <span>CSV 文件</span>
            </button>
            <button
              onClick={downloadCsvTemplate}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white rounded-b-lg transition-colors"
            >
              <FileSpreadsheet size={14} />
              <span>CSV 模板</span>
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleFileChange}
        />
        <input
          ref={csvInputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={handleCsvChange}
        />
      </div>

      {error && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm animate-pulse">
          {error}
        </div>
      )}
    </div>
  );
};

export default Toolbar;
