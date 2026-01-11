
import React, { useState, useEffect, useRef } from 'react';
import { 
  Book, Plus, Download, Upload, Trash2, ArrowLeft, Save, Share2, FileJson, FileText, Settings, Cpu, ChevronRight, Check, Key, Globe
} from 'lucide-react';
import { Button, LoadingOverlay, Modal } from './components/Shared';
import { Stage1Architecture } from './components/Stage1Architecture';
import { Stage2Planning } from './components/Stage2Planning';
import { Stage3Writing } from './components/Stage3Writing';
import { Project, LLMProvider, PROVIDER_MODELS, PROVIDER_DEFAULTS } from './types';

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() => {
    try { 
      const saved = localStorage.getItem("novel_v46_projects");
      return saved ? JSON.parse(saved) : []; 
    } catch { return []; }
  });
  
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState(1);
  const [activeIdx, setActiveIdx] = useState(0);
  const [loading, setLoading] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const projectsRef = useRef(projects);
  const currentProject = projects.find(p => p.id === currentId);

  useEffect(() => { projectsRef.current = projects; }, [projects]);

  useEffect(() => {
    const saveToStorage = () => {
      localStorage.setItem("novel_v46_projects", JSON.stringify(projectsRef.current));
      setLastSaved(new Date());
    };
    const intervalId = setInterval(saveToStorage, 2 * 60 * 1000); 
    const handleBeforeUnload = () => saveToStorage();
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') saveToStorage();
    });
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  const updateProject = (newProj: Project) => {
    setProjects(prev => prev.map(p => p.id === newProj.id ? { ...newProj, lastModified: Date.now() } : p));
  };

  const persistProjectsImmediately = (newProjects: Project[]) => {
      setProjects(newProjects);
      projectsRef.current = newProjects;
      localStorage.setItem("novel_v46_projects", JSON.stringify(newProjects));
      setLastSaved(new Date());
  };

  const createProject = () => {
    const newProj: Project = { 
        id: Date.now().toString(), 
        title: "新书", 
        lastModified: Date.now(), 
        idea: "", 
        currentStep: 1, 
        plotProgress: 0,
        totalChaptersEst: 300, 
        architecture: {}, 
        characterList: [], 
        chapters: [], 
        content: {}, 
        settings: { 
            styles: [], 
            tones: [],
            llmConfig: { provider: 'gemini', model: 'gemini-3-flash-preview', baseUrl: '' }
        } 
    };
    persistProjectsImmediately([...projects, newProj]);
    setCurrentId(newProj.id);
    setActiveStep(1);
  };

  const deleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault();
    if(window.confirm('确定要删除这本书吗？')) {
        setProjects(prev => {
            const newProjects = prev.filter(x => x.id !== id);
            persistProjectsImmediately(newProjects);
            return newProjects;
        });
    }
  };

  const importProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if(!f) return; 
    const r = new FileReader(); 
    r.onload = ev => {
        try {
            const p = JSON.parse(ev.target?.result as string);
            p.id = Date.now().toString(); 
            persistProjectsImmediately([...projects, p]);
            alert("导入成功！");
        } catch(err) { alert("格式错误"); }
    }; 
    r.readAsText(f); e.target.value = '';
  };

  const downloadFile = (type: 'json' | 'txt' | 'word') => {
    if (!currentProject) return;
    let content = "", mime = "", filename = `${currentProject.title}.${type}`;
    if (type === 'json') { 
        content = JSON.stringify(currentProject, null, 2); mime = 'application/json'; 
    } else if (type === 'txt') {
        content = currentProject.chapters.map((ch,i)=>`第${i+1}章 ${ch.title}\n${currentProject.content?.[ch.id]||""}`).join("\n");
        mime = 'text/plain;charset=utf-8';
    } else {
        content = currentProject.chapters.map(ch=>`<h2>${ch.title}</h2><p>${(currentProject.content?.[ch.id]||"").replace(/\n/g,"<br/>")}</p>`).join("");
        mime = 'application/msword;charset=utf-8'; filename=`${currentProject.title}.doc`;
    }
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    setShowShareModal(false);
  };

  const handleProviderChange = (prov: LLMProvider) => {
    if (!currentProject) return;
    const defaults = PROVIDER_DEFAULTS[prov];
    updateProject({ ...currentProject, settings: { ...currentProject.settings, llmConfig: { ...currentProject.settings.llmConfig!, provider: prov, model: defaults.model, baseUrl: defaults.baseUrl } } });
  };

  const renderDashboard = () => (
    <div className="h-screen bg-slate-50 flex flex-col overflow-y-auto">
      <div className="max-w-6xl mx-auto w-full flex-1 p-8">
        <h1 className="text-2xl font-bold text-slate-800 mb-8 flex items-center gap-2"><Book className="text-indigo-600"/> Novel Pipeline Studio</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div onClick={createProject} className="bg-white border-2 border-dashed border-indigo-200 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer h-40 hover:bg-indigo-50 transition-colors"><Plus size={32} className="text-indigo-400"/><span className="font-bold text-slate-600 text-sm mt-2">新建小说</span></div>
          <div onClick={() => fileInputRef.current?.click()} className="bg-white border-2 border-dashed border-emerald-200 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer h-40 hover:bg-emerald-50 transition-colors"><Upload size={32} className="text-emerald-400"/><span className="font-bold text-slate-600 text-sm mt-2">导入工程</span><input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={importProject}/></div>
          {projects.map(p => (
            <div key={p.id} onClick={() => { setCurrentId(p.id); setActiveStep(1); }} className="bg-white border rounded-xl p-4 shadow-sm h-40 flex flex-col hover:shadow-md cursor-pointer group">
              <h3 className="font-bold text-slate-800 truncate">{p.title}</h3>
              <p className="text-xs text-slate-500 line-clamp-3 mt-1 flex-1">{p.idea || "暂无简介"}</p>
              <div className="flex justify-between items-center mt-2 border-t pt-2"><span className="text-[10px] text-slate-400">{new Date(p.lastModified).toLocaleDateString()}</span><button onClick={(e) => deleteProject(p.id, e)} className="text-slate-300 hover:text-red-500 p-2"><Trash2 size={16}/></button></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderEditor = () => (
    <div className="h-screen bg-[#F8F9FC] text-slate-900 flex flex-col overflow-hidden">
      {loading && <LoadingOverlay msg={loading} modelId={currentProject!.settings.llmConfig?.model} />}
      <header className="h-14 bg-white border-b flex items-center px-4 shrink-0 z-40 justify-between">
        <div className="flex items-center gap-2">
            <button onClick={() => setCurrentId(null)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600"><ArrowLeft size={18}/></button>
            <input className="font-bold text-base bg-transparent outline-none rounded px-1" value={currentProject!.title} onChange={e => updateProject({...currentProject!, title: e.target.value})}/>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 rounded-lg p-0.5">
              {[1,2,3].map(s => (
                  <button key={s} onClick={() => setActiveStep(s)} 
                    className={`px-3 py-1 text-xs rounded-md transition-all ${activeStep===s ? 'bg-white shadow text-indigo-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}>
                    {s===1?'架构':s===2?'编排':'写作'}
                  </button>
              ))}
          </div>
          <button onClick={() => setShowSettingsModal(true)} className="p-2 hover:bg-slate-100 rounded text-slate-600"><Settings size={18}/></button>
          <button onClick={() => setShowShareModal(true)} className="p-2 hover:bg-slate-100 rounded text-slate-600"><Share2 size={18}/></button>
        </div>
      </header>
      <main className="flex-1 overflow-hidden">
        {activeStep === 1 && <div className="h-full overflow-y-auto p-6"><Stage1Architecture project={currentProject!} updateProject={updateProject} setLoading={setLoading} setActiveStep={setActiveStep} /></div>}
        {activeStep === 2 && <div className="h-full overflow-y-auto p-6"><Stage2Planning project={currentProject!} updateProject={updateProject} setLoading={setLoading} setActiveStep={setActiveStep} /></div>}
        {activeStep === 3 && <div className="h-full"><Stage3Writing project={currentProject!} updateProject={updateProject} setLoading={setLoading} activeIdx={activeIdx} setActiveIdx={setActiveIdx} /></div>}
      </main>
      <Modal isOpen={showSettingsModal} onClose={() => setShowSettingsModal(false)} title="全局设置">
        <div className="space-y-6">
            <div className="grid grid-cols-4 gap-2">{(['gemini', 'deepseek', 'qwen', 'openai'] as LLMProvider[]).map(prov => (<button key={prov} onClick={() => handleProviderChange(prov)} className={`p-3 border rounded-xl text-xs font-bold uppercase ${currentProject!.settings.llmConfig?.provider === prov ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-200' : 'bg-white'}`}>{prov}</button>))}</div>
            <div className="space-y-2"><label className="text-xs font-bold text-slate-500">API Key</label><input type="password" className="w-full p-2 border rounded-lg text-sm font-mono" value={currentProject!.settings.llmConfig?.apiKey || ""} onChange={e => updateProject({...currentProject!, settings: {...currentProject!.settings, llmConfig: {...currentProject!.settings.llmConfig!, apiKey: e.target.value}}})}/></div>
            <div className="space-y-2"><label className="text-xs font-bold text-slate-500">Base URL (API 地址)</label><input type="text" className="w-full p-2 border rounded-lg text-sm font-mono" value={currentProject!.settings.llmConfig?.baseUrl || ""} placeholder="例如: https://api.openai.com/v1" onChange={e => updateProject({...currentProject!, settings: {...currentProject!.settings, llmConfig: {...currentProject!.settings.llmConfig!, baseUrl: e.target.value}}})}/></div>
            <div className="space-y-2 h-60 overflow-y-auto pr-1">{(PROVIDER_MODELS[currentProject!.settings.llmConfig?.provider || 'gemini']).map(opt => (<button key={opt.id} onClick={() => updateProject({...currentProject!, settings: {...currentProject!.settings, llmConfig: {...currentProject!.settings.llmConfig!, model: opt.id}}})} className={`w-full p-3 border rounded-xl text-left flex justify-between items-center ${currentProject!.settings.llmConfig?.model === opt.id ? 'bg-indigo-600 text-white' : 'bg-white'}`}><div className="font-bold text-sm">{opt.name}</div>{currentProject!.settings.llmConfig?.model === opt.id && <Check size={18}/>}</button>))}</div>
            
            <div className="flex gap-3 pt-4 border-t">
                <Button variant="secondary" className="flex-1 text-red-500 hover:bg-red-50 hover:border-red-200" onClick={() => {
                    if(window.confirm('确定要清除本项目的所有 API Key 和 Base URL 设置吗？')) {
                        updateProject({...currentProject!, settings: {...currentProject!.settings, llmConfig: {...currentProject!.settings.llmConfig!, apiKey: '', baseUrl: ''}}});
                    }
                }}>
                    <Trash2 size={16}/> 清除敏感信息
                </Button>
                <Button className="flex-1" onClick={() => setShowSettingsModal(false)}>
                    <Save size={16}/> 保存设置
                </Button>
            </div>
        </div>
      </Modal>
      <Modal isOpen={showShareModal} onClose={() => setShowShareModal(false)} title="导出项目"><div className="space-y-4"><Button onClick={() => downloadFile('json')} className="w-full">导出 JSON 工程文件</Button><Button onClick={() => downloadFile('word')} variant="secondary" className="w-full">导出 Word 稿件</Button></div></Modal>
    </div>
  );

  return <>{(!currentId || !currentProject) ? renderDashboard() : renderEditor()}</>;
}
