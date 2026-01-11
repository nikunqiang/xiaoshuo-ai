
import React, { useState, useEffect } from 'react';
import { Palette, Trash2, ChevronRight, BrainCircuit, PlayCircle, Settings2, Check, Sparkles, Inbox, Hash, Wand2, Lightbulb, FolderOpen, Users, RotateCcw, Brain, PenTool, PencilLine } from 'lucide-react';
import { Button, TagSelector, Modal } from './Shared';
import { Project, WRITING_STYLES, STORY_TONES, KeyMilestone } from '../types';
import { callGemini, safeJsonParse, GEMINI_MODELS } from '../services/gemini';

interface Props {
  project: Project;
  updateProject: (p: Project) => void;
  setLoading: (msg: string | null) => void;
  setActiveStep: (step: number) => void;
}

const cleanText = (val: any) => {
  if (val === null || val === undefined) return "";
  if (typeof val === 'string') return val;
  if (typeof val === 'object') return val.content || val.text || val.summary || JSON.stringify(val);
  return String(val);
};

const parseRange = (str: string): { start: number, end: number } | null => {
    if (!str) return null;
    const nums = str.match(/\d+/g);
    if (!nums || nums.length === 0) return null;
    const start = parseInt(nums[0]);
    const end = nums.length > 1 ? parseInt(nums[1]) : start; 
    return { start, end };
};

export const Stage2Planning: React.FC<Props> = ({ project, updateProject, setLoading, setActiveStep }) => {
  const [batchSize, setBatchSize] = useState<number>(10); 
  const [activeCastIds, setActiveCastIds] = useState<number[]>([]);
  const [showCastModal, setShowCastModal] = useState(false);

  const totalChaptersEst = project.totalChaptersEst !== undefined && project.totalChaptersEst > 0 ? project.totalChaptersEst : 300;
  const generatedCount = project.chapters.length;

  const currentStart = generatedCount + 1;
  const currentEnd = generatedCount + batchSize;
  
  const currentProgress = Math.min(100, (generatedCount / totalChaptersEst) * 100);
  const remainingProgress = 100 - currentProgress;
  const batchIncrementPercent = Math.min(100, (batchSize / totalChaptersEst) * 100);
  
  useEffect(() => {
    if (Math.abs((project.plotProgress || 0) - currentProgress) > 0.1) {
        updateProject({ ...project, plotProgress: Number(currentProgress.toFixed(2)) });
    }
  }, [generatedCount, totalChaptersEst]);

  useEffect(() => {
    if (activeCastIds.length === 0 && project.characterList.length > 0) {
        setActiveCastIds(project.characterList.map(c => c.id));
    }
  }, [project.characterList]);

  const updateEstTotal = (valStr: string) => {
      const val = parseInt(valStr);
      updateProject({ ...project, totalChaptersEst: isNaN(val) ? 0 : val });
  };

  const toggleCast = (id: number) => {
    setActiveCastIds(prev => prev.includes(id) ? prev.filter(cid => cid !== id) : [...prev, id]);
  };
  const selectAllCast = () => setActiveCastIds(project.characterList.map(c => c.id));
  const clearCast = () => setActiveCastIds([]);

  const runAI = async (msg: string, prompt: string, sys: string, isJson: boolean) => {
    setLoading(msg);
    try {
      const modelId = project.settings.llmConfig?.model || GEMINI_MODELS.PRO;
      return await callGemini(prompt, sys, isJson, modelId, 0.85, project.settings.llmConfig);
    } catch (e: any) {
      alert(e.message);
      return null;
    } finally {
      setLoading(null);
    }
  };

  const handleAISelectCast = async () => {
    const startCh = project.chapters.length + 1;
    const endCh = project.chapters.length + batchSize;
    const plotStructure = project.architecture.plotStructure || project.architecture.mainPlot || "";
    const charList = project.characterList.map(c => ({ id: c.id, name: c.name, appearance: c.appearancePeriod }));
    
    const prompt = `
    【指令：AI 智能挑选登场角色】
    小说当前规划范围：第 ${startCh} 章 至 第 ${endCh} 章。
    主线构架蓝图："""${plotStructure.slice(0, 3000)}"""
    待选角色矩阵：${JSON.stringify(charList)}
    
    任务：基于当前的章节进度（第 ${startCh}-${endCh} 章）和主线剧情的发展逻辑，分析哪些角色最应该在这段剧情中活跃。
    返回 JSON 格式：{ "selectedIds": [角色ID列表] }`;

    const result = await runAI("AI 正在根据剧情进度筛选登场人物...", prompt, "Director", true);
    if (!result) return;
    const data = safeJsonParse(result);
    if (data && Array.isArray(data.selectedIds)) {
        setActiveCastIds(data.selectedIds);
        alert(`AI 已为您挑选了 ${data.selectedIds.length} 位核心角色。`);
    }
  };

  const clearAllChapters = () => {
    if (window.confirm("确定要清空所有章节编排吗？")) {
      updateProject({ ...project, chapters: [], plotProgress: 0 });
    }
  };

  const checkMilestoneActive = (chapterIdx: number, milestones: KeyMilestone[] = []) => {
      if (!milestones || milestones.length === 0) return false;
      const currentChNum = chapterIdx + 1;
      return milestones.some(m => {
          const range = parseRange(m.expectedChapterRange || "");
          return range ? (currentChNum >= range.start && currentChNum <= range.end) : false;
      });
  };

  const handleGenerateMilestones = async () => {
     const plotStructure = project.architecture.plotStructure || project.architecture.mainPlot || "";
     const prompt = `根据小说架构深度提取核心剧情锚点（里程碑）。预计总章数：${totalChaptersEst}章。
     架构参考："""${plotStructure}"""
     返回 JSON 格式: { "milestones": [ { "name": "锚点名称", "type": "growth", "description": "具体内容", "expectedChapterRange": "150-165", "progressPercentage": 50 } ] }`;
     
     const text = await runAI("正在推演剧情锚点...", prompt, "Architect", true);
     if (!text) return;
     const data = safeJsonParse(text);
     if (data?.milestones) {
         const newMilestones = data.milestones.map((m: any, i: number) => ({ id: Date.now() + i, ...m }));
         updateProject({ ...project, architecture: { ...project.architecture, keyMilestones: newMilestones } });
         alert("剧情锚点提取成功！");
     }
  };

  const polishChapterSummary = async (idx: number) => {
    const chapter = project.chapters[idx];
    const plotContext = project.architecture.plotStructure || project.architecture.mainPlot || "无主线大纲";
    
    const prompt = `
    【指令：章节细纲深度润色】
    
    小说背景与主线：
    """${plotContext.slice(0, 1500)}"""
    
    当前章节：第 ${idx + 1} 章 《${chapter.title}》
    当前草稿/关键词：
    """${chapter.summary || "（暂无详细内容，请根据标题和主线推演）"}"""
    
    任务：请对本章的剧情细纲进行深度润色、扩充和优化。
    
    要求：
    1. **细节填充**：补充具体的场景描写、动作交互和心理活动线索。
    2. **冲突强化**：让剧情更具张力，避免流水账。
    3. **逻辑修正**：确保符合主线逻辑。
    4. **篇幅适中**：生成约 300-500 字的详尽细纲。
    
    返回：直接返回润色后的细纲文本。`;

    const text = await runAI(`正在润色第 ${idx+1} 章细纲...`, prompt, "Editor", false);
    if (text) {
        const newChapters = [...project.chapters];
        newChapters[idx] = { ...newChapters[idx], summary: cleanText(text) };
        updateProject({ ...project, chapters: newChapters });
    }
  };

  // 辅助函数：提取当前进度对应的主线模块和支线任务
  const getRelevantContext = (startPct: number, endPct: number) => {
    // 1. 筛选主线模块 (5% 颗粒度)
    // 逻辑：模块的区间是 (b.progress - 5) 到 b.progress。
    // 如果 [startPct, endPct] 与模块区间有交集，则该模块有效。
    const relevantBlocks = project.architecture.plotBlocks?.filter(b => {
        const blockStart = b.progress - 5;
        const blockEnd = b.progress;
        // 简单的区间重叠判断: max(start1, start2) < min(end1, end2)
        return Math.max(startPct, blockStart) < Math.min(endPct, blockEnd);
    }) || [];

    // 2. 筛选支线任务
    // 逻辑：解析 period 字段中的百分比数字
    const relevantQuests = project.architecture.sideQuests?.filter(q => {
        const match = q.period?.match(/(\d+)%/);
        if (match) {
            const questPct = parseInt(match[1]);
            return questPct >= startPct && questPct <= endPct;
        }
        return false;
    }) || [];

    return {
        plotContext: relevantBlocks.map(b => `【主线进度模块 ${b.progress-5}% - ${b.progress}%】:\n${b.content}`).join('\n\n'),
        questContext: relevantQuests.map(q => `【触发支线任务】(进度${q.period}): ${q.title} - ${q.process}`).join('\n\n')
    };
  };

  const generateChapters = async () => {
    const activeChars = project.characterList.filter(c => activeCastIds.includes(c.id));
    const inactiveChars = project.characterList.filter(c => !activeCastIds.includes(c.id));
    
    const currentStartPercent = (generatedCount / totalChaptersEst) * 100;
    const currentEndPercent = (currentEnd / totalChaptersEst) * 100;
    
    // 获取当前百分比对应的“锁定模块”
    const { plotContext, questContext } = getRelevantContext(currentStartPercent, currentEndPercent);

    // FIX: 提取最近 5 章的摘要作为“前情回顾”，防止内容重复
    const startIdx = Math.max(0, project.chapters.length - 5);
    const prevContext = project.chapters.slice(-5).map((c, i) => `[第${startIdx + i + 1}章] ${c.title}: ${c.summary}`).join('\n');

    const activeNames = activeChars.map(c => c.name).join('、');
    const inactiveNames = inactiveChars.map(c => c.name).join('、');
    
    const charAppearanceRules = project.characterList.map(c => `[${c.name}] 原始出场设定: ${c.appearancePeriod || "未指定"}`).join('\n');

    const prompt = `
    【批量章节编排任务】
    目标章节区间：第 ${currentStart} 章 —— 第 ${currentEnd} 章
    当前剧情推进进度：${currentStartPercent.toFixed(2)}% —— ${currentEndPercent.toFixed(2)}%
    
    【前情回顾 (Context of Previous Chapters)】：
    ${prevContext || "（无，这是开篇）"}

    【核心约束 - 进度锚定规则 (DO NOT DELETE)】：
    1. **第一序列规则**：必须严格识别并锁定下方提供的【锁定主线模块】内容。
    2. **对应关系**：
       - 若生成进度属于 0%-5% 区间，必须且只能引用 0%-5% 的主线内容。
       - 若进度跨越（如 4%-7%），请先完成 0%-5% 模块的收尾，再开启 5%-10% 模块的开头。
       - **禁止越级**：严禁编写超出当前进度（${currentEndPercent.toFixed(2)}%）以后的大纲内容。
    3. **扩充原则**：如果当前进度对应的主线内容较少（例如只是一个过场），你可以自动生成副本、日常或小冲突来填充章节，但**绝对不能脱离该进度阶段的战力、地图和剧情约束**。
    4. **去重与连续性 (Anti-Repetition)**：
       - **严禁重复**：检测【前情回顾】中的剧情，如果【锁定主线模块】中的某个事件已经在前情中发生过，**绝对不要**再次生成，直接推进到该事件的后续影响或下一个事件。
       - **紧密衔接**：新生成的第 ${currentStart} 章必须紧接在前情回顾的最后一章之后。

    【锁定主线模块 (High Priority)】：
    ${plotContext || "（当前进度暂无特定主线模块，请基于整体大纲进行合理填充）"}

    【相关支线任务 (Optional)】：
    ${questContext || "（当前进度无特定支线）"}
    
    【角色控制】：
    - 必须登场：${activeNames || '无'}
    - 严禁出现：${inactiveNames || '无'}
    - 角色设定参考：
    ${charAppearanceRules}

    【执行准则】：
    - **逻辑衔接**：必须紧接第 ${currentStart - 1} 章。
    - **写作指导**：writingGuidance 需给出具体的写法建议。

    返回 JSON: { "chapters": [ { "title": "章节标题", "summary": "详尽剧情综述(需体现进度推进)", "writingGuidance": "写作建议" } ] }`;

    const text = await runAI(`规划第 ${currentStart}-${currentEnd} 章...`, prompt, "Master Plotter", true);
    if (!text) return;
    const data = safeJsonParse(text);
    if (data?.chapters) {
      const cleanChapters = data.chapters.map((c: any, i: number) => ({ 
          id: Date.now() + i, 
          title: cleanText(c.title), 
          summary: cleanText(c.summary), 
          writingGuidance: cleanText(c.writingGuidance) 
      }));
      updateProject({ ...project, chapters: [...project.chapters, ...cleanChapters], plotProgress: Number(currentEndPercent) });
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-24 px-2 md:px-0 relative">
      <div className="bg-indigo-50 p-6 rounded-xl border border-indigo-100 flex flex-col gap-6">
          <div className="flex justify-between items-center">
              <h3 className="font-bold text-indigo-900 text-lg flex items-center gap-2"><Settings2 size={20}/> 章节生成控制台</h3>
              <Button size="sm" variant="ghost" className="text-red-500 hover:bg-red-50" onClick={clearAllChapters}><RotateCcw size={14} className="mr-1"/> 重置进度</Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-white p-6 rounded-lg border shadow-sm">
              <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-bold text-slate-700">单次生成数量</label>
                    <div className="flex items-center gap-2 bg-slate-100 px-2 py-1 rounded border">
                        <Hash size={14} className="text-slate-400"/>
                        <input type="number" className="w-12 bg-transparent text-xs font-bold text-indigo-600 outline-none text-center" value={batchSize} onChange={(e) => setBatchSize(Math.max(1, Math.min(200, parseInt(e.target.value) || 1)))} />
                    </div>
                  </div>
                  <input type="range" min="1" max="100" step="1" value={batchSize} onChange={(e) => setBatchSize(parseInt(e.target.value))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"/>
              </div>
              <div className="space-y-4">
                  <div className="flex justify-between items-end">
                      <label className="text-sm font-bold text-slate-700">剧情推进进度</label>
                      <span className="text-sm font-bold text-indigo-600">{currentProgress.toFixed(1)}%</span>
                  </div>
                  <div className="h-4 w-full bg-slate-200 rounded-full overflow-hidden flex shadow-inner relative text-[8px] text-white">
                      <div className="h-full bg-emerald-500 transition-all duration-500 flex items-center justify-center" style={{ width: `${currentProgress}%` }}>已生成</div>
                      <div className="h-full bg-indigo-400/50 transition-all duration-500 flex items-center justify-center" style={{ width: `${batchIncrementPercent}%` }}>本次增量</div>
                  </div>
              </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             <div className="bg-white p-6 rounded-lg border border-indigo-100 shadow-sm flex items-center justify-between group hover:border-indigo-300 transition-colors">
                <div className="flex items-center gap-4">
                    <div className="bg-indigo-100 p-3 rounded-full text-indigo-600"><Users size={24}/></div>
                    <div>
                        <h4 className="font-bold text-slate-800">登场角色自选</h4>
                        <p className="text-xs text-slate-500">已选: <span className="font-bold text-indigo-600">{activeCastIds.length}</span> / {project.characterList.length} 人</p>
                    </div>
                </div>
                <Button onClick={() => setShowCastModal(true)} variant="secondary" className="px-2 py-1"><FolderOpen size={16}/></Button>
             </div>

             <div className="bg-white p-6 rounded-lg border border-indigo-100 shadow-sm flex flex-col group hover:border-indigo-300 transition-colors">
                <div className="flex justify-between items-center mb-2">
                    <div className="flex items-center gap-2">
                        <Inbox size={20} className="text-amber-500"/>
                        <h4 className="font-bold text-slate-800">剧情锚点 (Milestones)</h4>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="flex items-center bg-indigo-50 rounded px-2 py-1 gap-1 border border-indigo-100">
                            <input 
                                className="w-12 bg-transparent text-xs font-bold outline-none text-center text-indigo-700" 
                                value={project.totalChaptersEst || ""} 
                                placeholder="300"
                                onChange={e => updateEstTotal(e.target.value)} 
                            />
                            <span className="text-[10px] text-indigo-400 font-bold">章</span>
                        </div>
                        <Button onClick={handleGenerateMilestones} variant="ghost" className="text-xs p-1" title="根据架构推演锚点"><Sparkles size={14}/></Button>
                    </div>
                </div>
                <div className="flex-1 min-h-[80px] max-h-[120px] overflow-y-auto custom-scrollbar bg-slate-50 rounded border p-2 space-y-2">
                    {(!project.architecture.keyMilestones || project.architecture.keyMilestones.length === 0) ? (
                        <p className="text-[10px] text-slate-400 mt-2 text-center">暂无锚点数据，点击魔法棒生成</p>
                    ) : (
                        project.architecture.keyMilestones.map(m => (
                            <div key={m.id} className="bg-white p-2 rounded border text-[10px] flex justify-between items-center group relative shadow-sm hover:border-indigo-200">
                                <span className="truncate flex-1 font-bold text-slate-600">{m.name}</span>
                                <div className="flex flex-col items-end shrink-0 ml-2">
                                    <span className="text-slate-400 text-[8px] whitespace-nowrap">{m.expectedChapterRange}</span>
                                </div>
                                <div className="absolute inset-0 bg-indigo-600/95 text-white p-2 rounded opacity-0 group-hover:opacity-100 text-[9px] transition-opacity overflow-hidden">
                                    {m.description}
                                </div>
                            </div>
                        ))
                    )}
                </div>
             </div>
          </div>

          <div className="flex justify-center">
              <Button variant="thinking" size="lg" onClick={generateChapters} className="w-full md:w-2/3 py-4 shadow-lg text-lg font-bold" disabled={remainingProgress <= 0}><PlayCircle size={22}/> 开始批量编排 (第{currentStart}-{currentEnd}章)</Button>
          </div>
      </div>

      <div className="space-y-4">
          <div className="flex items-center justify-between pl-2">
              <h3 className="font-bold text-slate-700 text-lg">编排列表 ({project.chapters.length})</h3>
          </div>
          {project.chapters?.length === 0 ? (
              <div className="py-20 flex flex-col items-center justify-center text-slate-400 bg-white border rounded-xl border-dashed">
                  <PenTool size={48} className="mb-4 text-slate-200"/>
                  <p>暂无编排内容，请使用上方控制台生成章节细纲</p>
              </div>
          ) : (
            project.chapters.map((ch, idx) => {
               const isMilestone = checkMilestoneActive(idx, project.architecture.keyMilestones);
               return (
                <div key={ch.id} className={`bg-white p-6 rounded-xl border flex flex-col gap-4 relative group transition-all hover:shadow-md ${isMilestone ? 'border-red-300 bg-red-50/30' : 'hover:border-indigo-200'}`}>
                    <div className="flex gap-4 items-start">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold shrink-0 mt-1 shadow-inner ${isMilestone ? 'bg-red-100 text-red-600 ring-2 ring-red-200' : 'bg-slate-100 text-slate-500'}`}>{idx+1}</div>
                        <div className="flex-1 space-y-3 min-w-0">
                          <input className="font-bold flex-1 outline-none bg-transparent text-xl text-slate-800 w-full" value={ch.title} onChange={e=>{const n=[...project.chapters];n[idx].title=e.target.value;updateProject({...project, chapters:n})}} placeholder="章节标题"/>
                          <div className="space-y-3">
                            <div className="space-y-1">
                                <div className="flex justify-between items-center">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><Inbox size={10}/> 剧情细纲 (Summary)</label>
                                    <button onClick={() => polishChapterSummary(idx)} className="text-[10px] flex items-center gap-1 text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 px-2 py-0.5 rounded transition-colors"><Sparkles size={10}/> AI 润色</button>
                                </div>
                                <textarea className="w-full text-sm text-slate-600 bg-slate-50/50 p-4 rounded-lg outline-none resize-none border border-transparent focus:border-indigo-100 focus:bg-white transition-all" rows={3} value={ch.summary} onChange={e=>{const n=[...project.chapters];n[idx].summary=e.target.value;updateProject({...project, chapters:n})}} placeholder="章节剧情综述..."/>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold text-indigo-400 uppercase flex items-center gap-1"><PencilLine size={10}/> 写作指导 (Guidance)</label>
                                <textarea className="w-full text-xs text-indigo-600 bg-indigo-50/20 p-3 rounded-lg outline-none resize-none border border-dashed border-indigo-100 focus:border-indigo-300 focus:bg-white transition-all italic" rows={2} value={ch.writingGuidance || ""} onChange={e=>{const n=[...project.chapters];n[idx].writingGuidance=e.target.value;updateProject({...project, chapters:n})}} placeholder="本章写作要点指导..."/>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={()=>{const n=[...project.chapters];n.splice(idx,1);updateProject({...project, chapters:n})}} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-all" title="删除章节"><Trash2 size={18}/></button>
                        </div>
                    </div>
                </div>
               );
            })
          )}
      </div>

      {project.chapters.length > 0 && (
        <div className="flex justify-center pb-12 pt-6">
            <Button size="lg" variant="success" className="px-16 py-4 text-xl shadow-lg" onClick={() => setActiveStep(3)}>
                下一步：进入沉浸写作 <ChevronRight size={24}/>
            </Button>
        </div>
      )}

      {/* 登场角色选择 Modal */}
      <Modal isOpen={showCastModal} onClose={() => setShowCastModal(false)} title="登场角色自选">
        <div className="flex flex-col h-[65vh]">
            <div className="p-3 mb-4 flex justify-between items-center bg-indigo-50 rounded-lg border border-indigo-100">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-indigo-700">智能筛选模式</span>
                <span className="text-[10px] text-indigo-400">AI 将根据当前剧情进度推荐本阶段应登场的角色</span>
              </div>
              <Button size="sm" variant="thinking" className="text-[11px] py-1.5 h-auto px-4 shadow-sm" onClick={handleAISelectCast}>
                <Brain size={14} className="mr-2"/> AI 智能筛选
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                {project.characterList.map(char => (
                    <div 
                        key={char.id} 
                        onClick={() => toggleCast(char.id)} 
                        className={`p-3 rounded-xl border-2 flex flex-col gap-1 cursor-pointer transition-all ${activeCastIds.includes(char.id) ? 'bg-indigo-50 border-indigo-400 shadow-md ring-2 ring-indigo-100' : 'bg-white border-slate-100 hover:border-indigo-200'}`}
                    >
                        <div className="flex items-center gap-3">
                          <div className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${activeCastIds.includes(char.id) ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300'}`}>
                            {activeCastIds.includes(char.id) && <Check size={16} className="text-white"/>}
                          </div>
                          <span className={`font-bold text-sm truncate ${activeCastIds.includes(char.id) ? 'text-indigo-900' : 'text-slate-700'}`}>{char.name}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full ml-auto ${activeCastIds.includes(char.id) ? 'bg-indigo-200 text-indigo-700' : 'bg-slate-100 text-slate-500'}`}>{char.role}</span>
                        </div>
                        {char.appearancePeriod && (
                          <div className="text-[9px] text-indigo-500 mt-2 italic pl-9 line-clamp-1 border-l-2 border-indigo-200 ml-3">
                            原设出场: {char.appearancePeriod}
                          </div>
                        )}
                    </div>
                ))}
            </div>
            <div className="pt-6 mt-4 border-t flex justify-end gap-3 shrink-0">
                <Button size="sm" variant="ghost" className="text-slate-400" onClick={selectAllCast}>全选</Button>
                <Button size="sm" variant="ghost" className="text-slate-400" onClick={clearCast}>清空</Button>
                <Button onClick={() => setShowCastModal(false)} className="px-10">保存选择</Button>
            </div>
        </div>
      </Modal>
    </div>
  );
};
