
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { CheckCircle, History, Sparkles, UserCog, Type, ShieldAlert, Zap, Rocket, FileUp, Info, Check, PencilLine, Dice5, BrainCircuit, ChevronRight, ChevronLeft, BookOpen, Wand2, Lightbulb, Upload, Hash } from 'lucide-react';
import { Button, Modal } from './Shared';
import { Project, PRESET_WRITERS, MimicrySettings } from '../types';
import { callGemini, GEMINI_MODELS } from '../services/gemini';
// @ts-ignore
import * as mammoth from 'mammoth';

interface Props {
  project: Project;
  updateProject: (p: Project) => void;
  setLoading: (msg: string | null) => void;
  activeIdx: number;
  setActiveIdx: (idx: number) => void;
}

export const Stage3Writing: React.FC<Props> = ({ project, updateProject, setLoading, activeIdx, setActiveIdx }) => {
  const [showMimicModal, setShowMimicModal] = useState(false);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [showForbiddenModal, setShowForbiddenModal] = useState(false);
  const [showChapterList, setShowChapterList] = useState(false);
  const [writingMode, setWritingMode] = useState<'fast' | 'deep'>('deep');
  const styleFileInputRef = useRef<HTMLInputElement>(null);
  
  const mimicry = useMemo(() => project.settings.mimicry || { active: false, name: "鲁迅" }, [project.settings.mimicry]);
  const forbiddenWords = project.settings.forbiddenWords || "";
  const targetWords = project.settings.targetWords || 3000;

  const setMimicry = (newVal: MimicrySettings) => {
    updateProject({ ...project, settings: { ...project.settings, mimicry: newVal } });
  };

  const setTargetWords = (val: number) => {
    updateProject({ ...project, settings: { ...project.settings, targetWords: val } });
  };

  const setForbiddenWords = (val: string) => {
    updateProject({ ...project, settings: { ...project.settings, forbiddenWords: val } });
  };

  const activeCh = project.chapters?.[activeIdx];
  const content = project.content?.[activeCh?.id] || "";

  const wordCount = useMemo(() => {
    if (!content) return 0;
    return content.replace(/\s/g, '').length;
  }, [content]);

  // Check if summary is needed (every 10 chapters)
  const writtenChapters = useMemo(() => project.chapters.filter(ch => project.content?.[ch.id]), [project.content]);
  const needsSummary = useMemo(() => {
    const count = writtenChapters.length;
    // Remind every 10 chapters if no modular summary exists for the latest batch
    const moduleTag = `[BLOCK_CH_${count-9}_${count}]`;
    return count > 0 && count % 10 === 0 && !project.rollingSummary?.includes(moduleTag);
  }, [writtenChapters.length, project.rollingSummary]);

  const runAI = async (msg: string, prompt: string, sys: string, isJson: boolean, useProModel: boolean = true) => {
    setLoading(msg);
    try {
      const modelId = project.settings.llmConfig?.model || (useProModel ? GEMINI_MODELS.PRO : GEMINI_MODELS.FLASH);
      return await callGemini(prompt, sys + "。请使用中文创作。", isJson, modelId, 0.85, project.settings.llmConfig);
    } catch (e: any) {
      alert(e.message);
      return null;
    } finally {
        setLoading(null);
    }
  };

  const handleAISummary = async () => {
    const count = writtenChapters.length;
    const batchToSummarize = writtenChapters.slice(-10);
    // 仅提取正文部分作为唯一参考源
    const textToSummarize = batchToSummarize.map((ch, i) => `【第 ${count - 9 + i} 章正文内容】：\n${project.content?.[ch.id]?.slice(0, 2000)}`).join('\n\n---\n\n');
    
    const moduleTag = `[BLOCK_CH_${count-9}_${count}]`;
    const prompt = `
    【指令：剧情记忆提取 (模块化总结)】
    
    你的任务是分析并总结以下十个章节的“正文内容”。
    
    【核心原则】：
    1. **仅参考提供的正文文本**：严禁参考任何前期的大纲、架构或设定文档。总结必须真实反映在正文中已经发生的剧情和变化。
    2. **提取关键演变**：重点关注角色在正文中的年龄增长、境界突破、位置变迁以及关键对白中埋下的新伏笔。
    
    待分析正文：
    """${textToSummarize}"""
    
    请输出一份模块化剧情记忆，严格包含以下格式：
    ${moduleTag}
    【正文剧情概括】：(简述这十章正文发生了什么)
    【角色现状变化】：(根据正文描述，角色当前位置、年龄/外貌、实际达到的境界)
    【正文新增矛盾】：(在这十章正文中产生的核心冲突)
    【正文关键伏笔】：(正文中新出现的疑点或待解扣子)
    [END_BLOCK]
    
    要求：总结必须简洁准确，作为后续 AI 创作的真实“剧情记忆锚点”。该总结内容仅作为后台参考，严禁直接出现在后续生成的正文文本中。`;
    
    const result = await runAI("AI 正在深度提炼正文剧情记忆...", prompt, "Plot Content Analyst", false, true);
    if (result) {
        const newMemory = (project.rollingSummary || "") + `\n\n${result}`;
        updateProject({ ...project, rollingSummary: newMemory });
        alert(`第 ${count-9} 至 ${count} 章的“正文”剧情记忆已成功总结并模块化存入记忆池！`);
    }
  };

  const analyzeStyleFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading("正在深度识别文稿风格...");
    try {
        let textContent = "";
        if (file.name.endsWith('.docx')) {
            const arrayBuffer = await file.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            textContent = result.value;
        } else {
            textContent = await file.text();
        }
        const prompt = `分析以下文本风格 DNA，提取核心拟态参数（辞藻倾向、句子长度、叙事节奏、核心修辞、情感偏好）。样本："""${textContent.slice(0, 5000)}"""`;
        const result = await runAI("风格 DNA 识别中...", prompt, "Style Analyst", false, true);
        if (result) {
            setMimicry({ ...mimicry, active: true, analyzedStyle: result });
            alert("风格拟态识别成功！");
        }
    } catch (err: any) {
        alert("文稿解析失败：" + err.message);
    } finally {
        setLoading(null);
        e.target.value = '';
    }
  };

  const handleWrite = async (type: 'auto' | 'continue' = 'auto') => {
    if (!activeCh) return;
    
    // 还原掷骰子开篇逻辑
    const roll = Math.random() * 100;
    let openingInstruction = "";
    if (type === 'auto') {
        if (roll < 10) {
            openingInstruction = "【开头：钩子开篇 (10%)】用一个充满悬念、极具冲击力的动作或对白开头，迅速抓住读者眼球。";
        } else if (roll < 20) {
            openingInstruction = "【开头：意境渲染 (10%)】先用一段细腻的环境、氛围描写来烘托基调，再引出人物。";
        } else if (roll < 30) {
            openingInstruction = "【开头：直白切入 (10%)】不加铺垫，直接进入当前场景的核心冲突或关键事件。";
        } else if (roll < 80) { // 30 to 80 is 50%
            openingInstruction = "【开头：随机/标准开篇 (50%)】根据剧情逻辑自由选择最合适的开头方式，不拘一格。";
        } else { // 80 to 100 is 20%
            openingInstruction = `【开头：拟态风格 (20%)】完全模仿${mimicry.name || "目标作家"}的笔触和习惯进行开篇。`;
        }
    }

    const memoryPool = project.rollingSummary ? `【剧情记忆池（基于已写正文的模块化参考，严禁出现在生成的正文中）】：\n"""${project.rollingSummary}"""\n` : "";
    const forbiddenPrompt = forbiddenWords ? `【严禁出现的词汇/表达】：${forbiddenWords}\n` : "";
    const finalTargetWords = targetWords || 3000;
    const mimicryPrompt = mimicry.active ? (mimicry.analyzedStyle || "") + " " + (mimicry.customStylePrompt || "") : "沉浸式、富有张力的网文风格";
    
    const prompt = `
    【任务：创作第${activeIdx+1}章正文 - ${activeCh.title}】
    
    ${memoryPool}
    ${forbiddenPrompt}
    
    1. 创作参考：
       【全局主线】：${project.architecture.mainPlot?.slice(0, 300)}
       【架构蓝图】：${project.architecture.plotStructure?.slice(0, 800)}
       【本章摘要】：${activeCh.summary}
       【写作指导 (Technique)】：${activeCh.writingGuidance || "无特殊指导，请自由发挥"}
       【前情回顾】：${(project.content?.[project.chapters[activeIdx-1]?.id] || "第一章").slice(-1000)}
       
    2. 写作指令：
       - 目标字数：${finalTargetWords} 字。
       - 开头风格：${openingInstruction}
       - 拟态要求：${mimicryPrompt}
       - **视角严格约束**：必须始终保持**第三人称全知视角**进行描写。严禁出现“我”、“我们”等第一人称叙述（除非在角色对话中）。请确保叙事视角统一，不要在不同人物的内心独白间混乱切换，避免视角漂移。

    3. 【严厉的格式与输出约束】(Strict Formatting Rules)：
       - **纯文本输出**：仅输出小说正文内容。
       - **严禁使用 Markdown 符号**：**绝对禁止**使用星号(*)、井号(#)或其他任何 Markdown 格式符号进行加粗或标记。正文必须是纯净的文字。
       - **严禁章节内分节**：**绝对禁止**在正文中使用“1.”、“一、”、“(1)”等数字或序号对内容进行分节。本章必须是一个连贯、流畅的整体故事，段落之间自然过渡。
       - **严禁包含元数据**：不要输出“标题：xxx”、“摘要：xxx”等前缀，直接开始写正文第一段。
       
    请输出正文：`;

    const result = await runAI("正在创作正文...", prompt, "Senior Author", false, writingMode === 'deep');
    if (result) {
        updateProject({ ...project, content: { ...project.content, [activeCh.id]: type === 'continue' ? (content + "\n\n" + result) : result } });
    }
  };

  return (
    <div className="flex h-full w-full bg-[#F8F9FC] overflow-hidden">
      {/* Responsive Sidebar Layout */}
      <div 
        className={`fixed inset-y-0 left-0 w-72 bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col border-r 
          lg:static lg:translate-x-0 ${showChapterList ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="p-4 border-b flex items-center justify-between bg-slate-50 shrink-0 h-14">
             <h3 className="font-bold text-slate-700 flex items-center gap-2"><BookOpen size={18} className="text-indigo-600"/> 章节目录</h3>
             <div className="flex gap-1 lg:hidden">
                <button onClick={() => setShowChapterList(false)} className="p-2 hover:bg-slate-200 rounded-full text-slate-500"><ChevronLeft size={20}/></button>
             </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar bg-white">
             {project.chapters.map((ch, i) => (
                <div key={ch.id} onClick={() => { setActiveIdx(i); setShowChapterList(false); }} className={`p-3 rounded-lg text-sm cursor-pointer truncate flex justify-between items-center transition-all group ${activeIdx===i ? 'bg-indigo-600 text-white font-bold shadow-md' : 'hover:bg-slate-50 text-slate-600'}`}>
                    <span className="truncate flex-1">{i+1}. {ch.title}</span>
                    {project.content?.[ch.id] && <CheckCircle size={14} className={activeIdx===i ? "text-white/80" : "text-emerald-500"}/>}
                </div>
             ))}
        </div>
        <div className="p-4 border-t bg-slate-50 space-y-2">
            <Button size="sm" variant="secondary" className="w-full text-[10px]" onClick={() => setShowSummaryModal(true)}><History size={14} className="mr-1"/> 剧情记忆池</Button>
            {needsSummary && (
                <div className="bg-amber-50 border border-amber-200 p-2 rounded-lg animate-in slide-in-from-bottom-2">
                    <p className="text-[10px] text-amber-700 font-bold mb-1 flex items-center gap-1"><Sparkles size={10}/> 已完成新一轮 10 章写作</p>
                    <Button size="sm" variant="gold" className="w-full text-[10px]" onClick={handleAISummary}>总结前 10 章正文</Button>
                </div>
            )}
        </div>
      </div>

      {/* Mobile Handle */}
      {!showChapterList && (
          <button 
            onClick={() => setShowChapterList(true)}
            className="lg:hidden fixed left-0 top-1/2 -translate-y-1/2 z-40 bg-white border shadow-md py-6 px-1 rounded-r-xl text-slate-400"
          >
            <ChevronRight size={20}/>
          </button>
      )}

      {showChapterList && <div className="lg:hidden fixed inset-0 bg-black/20 z-40" onClick={() => setShowChapterList(false)}/>}

      {/* Main Editor */}
      <div className="flex-1 flex flex-col h-full w-full max-w-5xl mx-auto relative overflow-hidden">
        <div className="flex p-3 border-b justify-between items-center bg-slate-50/50 shrink-0 flex-wrap gap-2 md:mt-4 md:mx-4 md:rounded-t-xl md:border">
          <div className="flex items-center gap-3">
             <h2 className="font-bold text-slate-800 truncate max-w-[150px]">{activeCh?.title || "未选择章节"}</h2>
             <div className="flex items-center gap-1 bg-white border px-2 py-1 rounded-full shadow-sm">
                <span className="text-[10px] text-slate-400">{wordCount} / </span>
                <input 
                  type="number" 
                  className="w-12 text-[10px] text-indigo-600 font-bold outline-none bg-transparent"
                  value={targetWords || ""} 
                  onChange={e => setTargetWords(parseInt(e.target.value) || 0)}
                  placeholder="3000"
                />
                <span className="text-[10px] text-slate-400">字</span>
             </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="flex bg-slate-200 p-0.5 rounded-lg border">
                <button onClick={() => setWritingMode('fast')} className={`px-2 py-1 rounded-md text-[10px] font-bold ${writingMode === 'fast' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500'}`}>快速</button>
                <button onClick={() => setWritingMode('deep')} className={`px-2 py-1 rounded-md text-[10px] font-bold ${writingMode === 'deep' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500'}`}>深度</button>
            </div>
            <button onClick={() => setShowMimicModal(true)} className={`p-1.5 rounded-lg border transition-colors ${mimicry.active ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-white text-slate-400'}`} title="作家拟态设置"><UserCog size={16}/></button>
            <button onClick={() => setShowForbiddenModal(true)} className={`p-1.5 rounded-lg border transition-colors ${forbiddenWords ? 'bg-rose-50 text-rose-600 border-rose-200' : 'bg-white text-slate-400'}`} title="屏蔽词管理"><ShieldAlert size={16}/></button>
            <Button size="sm" variant="thinking" onClick={() => handleWrite('auto')} disabled={!activeCh}>开始创作</Button>
            <Button size="sm" variant="secondary" onClick={() => handleWrite('continue')} disabled={!activeCh || !content}>续写</Button>
          </div>
        </div>

        <textarea 
          className="flex-1 p-6 md:p-12 resize-none outline-none font-serif text-lg leading-loose text-slate-800 bg-white shadow-lg md:mx-4 md:mb-4 md:rounded-b-xl md:border custom-scrollbar selection:bg-indigo-100"
          value={content}
          onChange={e => updateProject({ ...project, content: { ...project.content, [activeCh!.id]: e.target.value } })}
          placeholder={activeCh ? "点击上方“开始创作”或在此手动输入正文..." : "请从左侧列表选择章节开始写作"}
          disabled={!activeCh}
        />
      </div>

      {/* Modals */}
      <Modal isOpen={showMimicModal} onClose={() => setShowMimicModal(false)} title="风格拟态 (Style Mimicry)">
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-slate-700">启用风格拟态</span>
                <button onClick={() => setMimicry({...mimicry, active: !mimicry.active})} className={`w-10 h-5 rounded-full transition-colors ${mimicry.active ? 'bg-indigo-600' : 'bg-slate-300'} relative`}>
                    <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${mimicry.active ? 'left-5.5' : 'left-0.5'}`}/>
                </button>
            </div>
            
            <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase flex justify-between items-center">
                    文稿风格识别
                    <button onClick={() => styleFileInputRef.current?.click()} className="text-indigo-600 flex items-center gap-1 hover:underline">
                        <Upload size={12}/> 上传文稿 (.txt, .docx)
                    </button>
                    <input type="file" ref={styleFileInputRef} className="hidden" accept=".txt,.docx" onChange={analyzeStyleFromFile}/>
                </label>
                {mimicry.analyzedStyle && (
                    <div className="p-2 bg-indigo-50 border border-indigo-100 rounded text-[10px] text-indigo-700 italic max-h-24 overflow-y-auto custom-scrollbar">
                        识别结果: {mimicry.analyzedStyle}
                    </div>
                )}
            </div>

            <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">目标名家/作家</label>
                <input className="w-full p-2 border rounded text-sm outline-none focus:ring-2 focus:ring-indigo-100" placeholder="作家名" value={mimicry.name} onChange={e => setMimicry({...mimicry, name: e.target.value})} />
                <div className="grid grid-cols-4 gap-1">{PRESET_WRITERS.slice(0, 12).map(w => <button key={w} onClick={() => setMimicry({...mimicry, name: w})} className={`p-1 text-[10px] border rounded truncate ${mimicry.name === w ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white hover:bg-slate-50'}`}>{w}</button>)}</div>
            </div>

            <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">风格微调指令</label>
                <textarea className="w-full h-24 p-2 border text-xs outline-none focus:ring-2 focus:ring-indigo-100 resize-none" placeholder="例如：叙事节奏再快一点，多用短句，加入冷硬的描写..." value={mimicry.customStylePrompt || ""} onChange={e => setMimicry({...mimicry, customStylePrompt: e.target.value})} />
            </div>
            
            <Button onClick={() => setShowMimicModal(false)} className="w-full py-3">保存拟态设置</Button>
        </div>
      </Modal>

      <Modal isOpen={showSummaryModal} onClose={() => setShowSummaryModal(false)} title="剧情记忆池 (基于正文的模块化总结)">
         <div className="space-y-2">
            <p className="text-[10px] text-slate-500 leading-relaxed flex items-center gap-1"><Info size={10}/> 此处的总结仅源自你已完成的“正文内容”，而非初始大纲。每 10 章一次模块化归纳，辅助 AI 维持创作一致性。</p>
            <textarea 
              className="w-full h-80 p-4 border rounded bg-slate-50 text-sm font-serif leading-relaxed outline-none focus:ring-2 focus:ring-indigo-100 custom-scrollbar" 
              value={project.rollingSummary || ""} 
              onChange={e => updateProject({...project, rollingSummary: e.target.value})} 
              placeholder="模块化正文总结区域..."
            />
         </div>
      </Modal>

      <Modal isOpen={showForbiddenModal} onClose={() => setShowForbiddenModal(false)} title="屏蔽词与写作禁区">
        <div className="space-y-4">
            <p className="text-xs text-slate-500">输入的词汇或规则将被强制注入 AI 提示词，严禁在正文中出现。</p>
            <textarea className="w-full h-40 p-4 border rounded outline-none focus:ring-2 focus:ring-rose-100 resize-none" placeholder="输入屏蔽词，用逗号隔开..." value={forbiddenWords} onChange={e => setForbiddenWords(e.target.value)} />
            <Button onClick={() => setShowForbiddenModal(false)} className="w-full" variant="secondary">完成设置</Button>
        </div>
      </Modal>
    </div>
  );
};
