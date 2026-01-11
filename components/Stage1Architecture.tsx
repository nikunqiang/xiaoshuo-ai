
import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Shuffle, Globe, Edit3, Users, UserCog, Plus, Image as ImageIcon, Wand2, Dice5, Trash2, ChevronRight, Layers, FileText, Target, Flame, Upload, Search, BookOpen, ArrowRight, RefreshCw, GitBranch, Thermometer, ShieldAlert, Map, Zap, Landmark, Compass, Gift, ShieldCheck, AlertTriangle, CheckCircle2, ArrowUp, ArrowDown, Scissors, ScrollText, ClipboardList, MapPin, Ghost, PencilLine, MoveUp, MoveDown, Wand, Clock, GitCommit, LayoutGrid, Maximize2 } from 'lucide-react';
import { Button, Modal, TagSelector } from './Shared';
import { Project, GENRES, SideQuest, WorldBible, Character, TimelineNode, PlotBlock } from '../types';
import { callGemini, safeJsonParse, GEMINI_MODELS } from '../services/gemini';
// @ts-ignore
import * as mammoth from 'mammoth';

interface Props {
  project: Project;
  updateProject: (p: Project) => void;
  setLoading: (msg: string | null) => void;
  setActiveStep: (step: number) => void;
}

const cleanText = (val: any) => {
  if (val === null || val === undefined) return "";
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    return val.content || val.text || val.summary || JSON.stringify(val);
  }
  return String(val);
};

const BIBLE_LABELS: Record<string, string> = {
  time: "时间背景",
  location: "地理环境",
  rules: "核心法则",
  socialStructure: "社会体系",
  powerSystem: "力量体系",
  mapStructure: "地图结构"
};

const ALL_BIBLE_KEYS: (keyof WorldBible)[] = ['time', 'location', 'rules', 'socialStructure', 'powerSystem', 'mapStructure'];

export const Stage1Architecture: React.FC<Props> = ({ project, updateProject, setLoading, setActiveStep }) => {
  const [showBlender, setShowBlender] = useState(false);
  const [blenderTags, setBlenderTags] = useState<string[]>([]);
  const [blenderInput, setBlenderInput] = useState("");

  const [showDeconstruct, setShowDeconstruct] = useState(false);
  const [deconstructMode, setDeconstructMode] = useState<'search' | 'file'>('search');
  const [bookSearchName, setBookSearchName] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [analysisResult, setAnalysisResult] = useState("");
  const [adaptationTags, setAdaptationTags] = useState<string[]>([]); 
  const [adaptationInput, setAdaptationInput] = useState(""); 
  const [adaptedResult, setAdaptedResult] = useState(""); 
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [charGenCount, setCharGenCount] = useState(5);

  const hasContent = !!(project.architecture?.mainPlot || project.characterList?.length > 0);

  useEffect(() => {
    if (!project.architecture.plotBlocks || project.architecture.plotBlocks.length === 0) {
       const initialBlocks: PlotBlock[] = Array.from({ length: 20 }, (_, i) => ({
           id: Date.now() + i,
           progress: (i + 1) * 5,
           content: ""
       }));
       updateProject({ ...project, architecture: { ...project.architecture, plotBlocks: initialBlocks } });
    }
  }, []);

  const runAI = async (msg: string, prompt: string, sys: string, isJson: boolean, preferredModelId?: string, temp: number = 0.85) => {
    setLoading(msg);
    try {
      const modelId = project.settings.llmConfig?.model || preferredModelId || GEMINI_MODELS.FLASH;
      const finalSys = sys + "。请务必始终使用中文（简体）进行回复 and 生成内容。";
      return await callGemini(prompt, finalSys, isJson, modelId, temp, project.settings.llmConfig);
    } catch (e: any) {
      alert(e.message);
      return null;
    } finally {
      setLoading(null);
    }
  };

  const syncBlocksToString = (blocks: PlotBlock[]) => {
      const combinedText = blocks
        .filter(b => b.content.trim() !== "")
        .map(b => `【进度 ${b.progress}%】\n${b.content}`)
        .join('\n\n');
      return combinedText;
  };

  const updateBlock = (idx: number, newContent: string) => {
      const newBlocks = [...(project.architecture.plotBlocks || [])];
      newBlocks[idx] = { ...newBlocks[idx], content: newContent };
      const combinedString = syncBlocksToString(newBlocks);
      updateProject({ 
          ...project, 
          architecture: { ...project.architecture, plotBlocks: newBlocks, plotStructure: combinedString } 
      });
  };

  const generateArchitecture = async () => {
    if (!project.idea) return alert("请先输入核心灵感");
    const prompt = `基于创意：${project.idea}。\n请构建完整的小说架构。
    【核心生成要求】：
    1. title: 书名
    2. worldBible: 包含时间、地理、法则、社会体系、地图板块。
    3. mainPlot: 主线梗概。
    4. characterList: 初始人物（需包含出场进度百分比，例如“0%”、“15%”、“80%”等）。
    返回 JSON: { "title": "书名", "worldBible": { "time": "", "location": "", "rules": "", "socialStructure": "", "powerSystem": "", "mapStructure": "" }, "mainPlot": "", "characterList": [ { "name": "", "role": "", "plotFunction": "", "traits": "", "bio": "", "appearancePeriod": "" } ] }`;
    const text = await runAI("构建深度世界观与架构...", prompt, "Architect", true, GEMINI_MODELS.PRO);
    if (!text) return;
    const data = safeJsonParse(text);
    if (data) {
      updateProject({
        ...project,
        title: cleanText(data.title || "未命名"),
        architecture: { ...project.architecture, worldBible: data.worldBible, mainPlot: cleanText(data.mainPlot) },
        characterList: (data.characterList || []).map((c: any, i: number) => ({ ...c, id: Date.now()+i }))
      });
    }
  };

  const generateAllWorldFields = async () => {
    if (!project.idea) return alert("请先输入核心灵感");
    const prompt = `基于核心灵感："""${project.idea}"""\n请一键联想并生成完整的世界观设定，必须与核心灵感紧密相关，逻辑自洽。\n返回 JSON 格式: { "time": "", "location": "", "rules": "", "socialStructure": "", "powerSystem": "", "mapStructure": "" }`;
    const text = await runAI("同步生成世界观...", prompt, "World Architect", true, GEMINI_MODELS.PRO);
    const data = safeJsonParse(text);
    if (data) updateProject({ ...project, architecture: { ...project.architecture, worldBible: data } });
  };

  const generateModularStructure = async () => {
    if (!project.architecture.mainPlot) return alert("请先生成大纲");
    
    // 构建世界观上下文，供 AI 严格参考
    const worldContext = ALL_BIBLE_KEYS
      .map(k => {
         const val = (project.architecture.worldBible as any)?.[k];
         return val ? `【${BIBLE_LABELS[k]}】:\n${val}` : null;
      })
      .filter(Boolean)
      .join('\n\n');

    // 【核心约束 - 禁止删除 (DO NOT DELETE)】：
    // 1. **设定一致性**：模块中的【境界状态】必须对应世界观中的“力量体系”；【剧情焦点】发生的地点必须对应“地图结构”或“地理环境”；严禁AI胡乱编纂与设定冲突的名词。
    // 2. **四维结构约束**：每个模块的内容 (content) 必须严格遵循以下四维结构，且**严禁出现具体章节编排字样**（如"第xx章"），仅描述该阶段的剧情发展：
    const prompt = `将小说主线拆解为 20 个连续的进度模块 (每 5% 一个)。
    
    【参考资料】：
    1. 核心灵感：${project.idea}
    2. 主线大纲：${project.architecture.mainPlot}
    3. 世界观设定 (必须严格遵循，特别是地点和力量体系)：
    ${worldContext || "（暂无详细设定，请基于灵感发挥）"}

    【核心约束 - 禁止删除 (DO NOT DELETE)】：
    1. **设定一致性**：模块中的【境界状态】必须对应世界观中的“力量体系”；【剧情焦点】发生的地点必须对应“地图结构”或“地理环境”；严禁AI胡乱编纂与设定冲突的名词。
    2. **四维结构约束**：每个模块的内容 (content) 必须严格遵循以下四维结构，且**严禁出现具体章节编排字样**（如"第xx章"），仅描述该阶段的剧情发展：
       - 【剧情焦点】：本阶段的核心冲突或事件焦点
       - 【境界状态】：主角的实力变化、心理状态或地位变化 (需符合力量体系设定)
       - 【详细情节】：具体的起承转合剧情脉络 (需符合主线走向)
       - 【结果】：本阶段的结局、收获或付出的代价

    返回 JSON: { "blocks": [ { "progress": 5, "content": "" }, ... ] }`;

    const text = await runAI("推演 20 个阶段架构...", prompt, "Architect", true, GEMINI_MODELS.PRO);
    if (!text) return;
    const data = safeJsonParse(text);
    if (data && Array.isArray(data.blocks)) {
        const newBlocks = data.blocks.map((b: any, i: number) => ({ id: Date.now() + i, progress: (i + 1) * 5, content: cleanText(b.content) }));
        updateProject({ ...project, architecture: { ...project.architecture, plotBlocks: newBlocks, plotStructure: syncBlocksToString(newBlocks) } });
    }
  };

  const optimizeBlock = async (idx: number) => {
    const block = project.architecture.plotBlocks?.[idx];
    if (!block) return;

    // 构建世界观上下文，供 AI 严格参考
    const worldContext = ALL_BIBLE_KEYS
      .map(k => {
         const val = (project.architecture.worldBible as any)?.[k];
         return val ? `【${BIBLE_LABELS[k]}】:\n${val}` : null;
      })
      .filter(Boolean)
      .join('\n\n');

    // 【核心约束 - 禁止删除 (DO NOT DELETE)】：
    // 1. **设定一致性**：扩展内容的地点、境界、势力必须严格引用上述世界观设定。
    // 2. **四维结构约束**：请严格按照以下四维格式生成，**严禁出现具体章节编排字样**。
    const prompt = `深度扩充进度 ${block.progress-5}% 到 ${block.progress}% 的剧情内容。
    
    【参考资料】：
    1. 主线大纲：${project.architecture.mainPlot}
    2. 世界观设定 (必须严格遵循，特别是地点和力量体系)：
    ${worldContext || "（暂无详细设定，请基于灵感发挥）"}
    
    【核心约束 - 禁止删除 (DO NOT DELETE)】：
    1. **设定一致性**：扩展内容的地点、境界、势力必须严格引用上述世界观设定，严禁脱离设定瞎编。
    2. **四维结构约束**：请严格按照以下四维格式生成，**严禁出现具体章节编排字样**（如"第xx章"）：
       - 【剧情焦点】
       - 【境界状态】(必须对应力量体系)
       - 【详细情节】(结合主线与设定)
       - 【结果】
    
    字数需求：1000字级高密度概括。`;

    const text = await runAI(`扩充第 ${idx+1} 模块...`, prompt, "Expander", false, GEMINI_MODELS.PRO);
    if (text) updateBlock(idx, text);
  };

  const generateWorldField = async (field: keyof WorldBible, label: string) => {
    const worldBible = project.architecture.worldBible || {};
    const currentVal = (worldBible as any)[field] || "";
    
    // 1. 构建上下文 (排除当前正在生成的字段，避免循环论证，但保留其他所有字段以确保一致性)
    // 【核心约束 - 禁止删除 (DO NOT DELETE)】：上下文关联逻辑
    const context = ALL_BIBLE_KEYS
      .filter(k => k !== field)
      .map(k => {
         const val = (worldBible as any)[k];
         return val ? `【${BIBLE_LABELS[k]}】:\n${val}` : null;
      })
      .filter(Boolean)
      .join('\n\n');

    // 2. 针对不同字段的特定指导指令
    // 【核心约束 - 禁止删除 (DO NOT DELETE)】：各模块的具体指导指令
    let specificInstruction = "";
    switch (field) {
        case 'mapStructure':
            specificInstruction = "请采用层级化结构设计。例如：将世界划分为几大板块（大陆/界域），每个板块下再细分为具体的国家、区域或秘境。请详细说明地理风貌如何影响势力分布，并确保地理结构能承载“力量体系”与“社会体系”。";
            break;
        case 'powerSystem':
            specificInstruction = "请详细定义力量的来源、等级划分（境界）、修炼代价及核心逻辑。需解释该体系如何塑造了当前的“社会结构”与“核心法则”。";
            break;
        case 'socialStructure':
            specificInstruction = "请构建具体的势力架构、阶级关系及种族/派系矛盾。需结合“地理环境”与“力量体系”进行推演，解释谁掌握了资源与权力。";
            break;
        case 'rules':
             specificInstruction = "请设定世界的底层运行逻辑（如：物理法则是否适用、魔法/灵气的基本公理、世界的禁忌与代价）。这是整个世界观的基石。";
             break;
        case 'location':
             specificInstruction = "请描述世界的整体氛围、气候特征及标志性景观。";
             break;
        case 'time':
             specificInstruction = "请确立当前的时间节点、历史纪元及文明发展阶段。";
             break;
        default:
            specificInstruction = "请丰富细节，使其更具逻辑性与沉浸感。";
    }

    const prompt = `
    【指令：世界观模块深度设计 - ${label}】
    
    1. 核心灵感 (Core Idea)：
    """${project.idea || "未定义"}"""
    
    2. 世界观上下文 (Context - 已有设定)：
    ${context || "（暂无其他模块设定，请基于核心灵感自由发挥）"}
    
    3. 当前${label}草稿 (如有，请基于此优化)：
    """${currentVal}"""
    
    4. 任务要求：
    请综合上述信息，深度设计或优化【${label}】。
    要求：逻辑严密，风格统一，细节丰富。
    
    【核心约束 - 禁止删除 (DO NOT DELETE)】：
    ${specificInstruction}
    
    请输出${label}的详细设定内容（无需返回JSON，直接输出文本）：`;

    const text = await runAI(`构筑${label}...`, prompt, "World Builder", false, GEMINI_MODELS.PRO);
    if (text) updateProject({ ...project, architecture: { ...project.architecture, worldBible: { ...project.architecture.worldBible, [field]: text } as any } });
  };

  const generateCharactersBulk = async () => {
    const prompt = `基于当前小说创意，批量构思 ${charGenCount} 个背景各异、性格鲜明的人物。
    【严格格式要求】请返回一个 JSON 数组，数组中每个对象必须严格包含以下字段：
    - name: 角色姓名
    - role: 角色定位 (如: 主角、重要配角、反派BOSS、路人)
    - traits: 性格标签
    - bio: 简要小传
    - plotFunction: 剧情作用
    - appearancePeriod: 预计出场进度 (格式: 0%-100%，代表本书进度百分比)
    
    小说创意参考：${project.idea || "未定义"}
    `;
    const text = await runAI(`生成角色...`, prompt, "Casting Director", true, GEMINI_MODELS.PRO);
    const data = safeJsonParse(text);
    if (Array.isArray(data)) {
        const newChars = data.map((c: any, i: number) => ({ 
            id: Date.now() + i,
            name: c.name || "未命名",
            role: c.role || "配角",
            traits: c.traits || "",
            bio: c.bio || "",
            plotFunction: c.plotFunction || "",
            imageUrl: c.imageUrl || "",
            appearancePeriod: c.appearancePeriod || "待定"
        }));
        updateProject({ ...project, characterList: [...project.characterList, ...newChars] });
    }
  };

  const supplementCharacter = async (idx: number) => {
    const char = project.characterList[idx];
    const prompt = `为角色【${char.name}】补全完整人设。
    【严格格式要求】请返回一个 JSON 对象，必须包含以下字段：
    - name: ${char.name}
    - role: 角色定位
    - traits: 性格标签
    - bio: 完整人物小传
    - plotFunction: 剧情作用
    - appearancePeriod: 预计出场进度 (格式: 0%-100%，代表本书进度百分比)
    `;
    const text = await runAI(`补全人设...`, prompt, "Character Designer", true, GEMINI_MODELS.PRO);
    const data = safeJsonParse(text);
    if (data) {
        const n = [...project.characterList];
        n[idx] = { 
            ...n[idx], 
            ...data,
            // Ensure fields are not undefined
            role: data.role || n[idx].role || "配角",
            appearancePeriod: data.appearancePeriod || n[idx].appearancePeriod || "待定"
        };
        updateProject({ ...project, characterList: n });
    }
  };

  const addManualSideQuest = () => {
    const newQuest: SideQuest = { id: Date.now(), title: "新支线任务", period: "", location: "", origin: "", process: "", rewardOrImpact: "", associatedCharacters: [] };
    updateProject({ ...project, architecture: { ...project.architecture, sideQuests: [...(project.architecture.sideQuests || []), newQuest] } });
  };

  const writeSideQuestWithAI = async (idx: number) => {
    const quest = project.architecture.sideQuests?.[idx];
    const context = (project.architecture.plotBlocks || []).map(b => `[进度${b.progress}%] ${b.content.substring(0, 100)}`).join('\n');
    
    const prompt = `完善以下支线任务：
    当前标题：${quest?.title}
    当前描述：${quest?.process}
    
    【参考-剧情进度模块】：
    ${context}

    【要求】：
    1. 补充 period (格式: "进度 xx% [主角状态]", 例如: "进度 10% 主角练气大圆满")
    2. 补充 location (地点)
    3. 丰富 process (起因-经过-结果-奖励，为章节生成提供详细细纲)
    
    返回 JSON 对象: { "title": "", "period": "", "location": "", "process": "" }`;

    const text = await runAI(`构思支线...`, prompt, "Quest Architect", true, GEMINI_MODELS.PRO);
    const data = safeJsonParse(text);
    if (data) {
        const n = [...(project.architecture.sideQuests || [])];
        n[idx] = { ...n[idx], ...data };
        updateProject({ ...project, architecture: { ...project.architecture, sideQuests: n } });
    }
  };

  const generateSideQuests = async () => {
    const context = (project.architecture.plotBlocks || []).map(b => `[进度${b.progress}%] ${b.content.substring(0, 100)}`).join('\n');
    const prompt = `基于当前小说架构，设计 3-5 个关键的支线任务。
    【参考-剧情进度模块】：
    ${context}

    【严格格式要求】：
    请返回一个 JSON 数组，每个对象包含：
    - title: 任务标题
    - period: 发生时间 (格式必须为: "进度 xx% [主角状态]", 例如: "进度 15% 主角金丹初期")
    - location: 发生地点
    - process: 包含起因、详细过程、结果与奖励 (作为章节生成的细纲依据)
    
    请确保支线任务插入在合适的剧情空隙中。`;

    const text = await runAI("推演支线...", prompt, "Quest Designer", true, GEMINI_MODELS.PRO);
    const data = safeJsonParse(text);
    if (Array.isArray(data)) {
       const newQuests = data.map((q: any, i: number) => ({ 
           id: Date.now() + i, 
           title: q.title || "新支线",
           period: q.period || "",
           location: q.location || "",
           process: q.process || "",
           origin: "", rewardOrImpact: "", associatedCharacters: [] 
       }));
       updateProject({ ...project, architecture: { ...project.architecture, sideQuests: [...(project.architecture.sideQuests || []), ...newQuests] } });
    }
  };

  const moveSideQuest = (idx: number, direction: 'up' | 'down') => {
    const n = [...(project.architecture.sideQuests || [])];
    if (direction === 'up' && idx > 0) [n[idx], n[idx - 1]] = [n[idx - 1], n[idx]];
    else if (direction === 'down' && idx < n.length - 1) [n[idx], n[idx + 1]] = [n[idx + 1], n[idx]];
    updateProject({ ...project, architecture: { ...project.architecture, sideQuests: n } });
  };

  const optimizeMainPlot = async () => {
    const prompt = `优化一份高质量的主线大纲。`;
    const text = await runAI("构写大纲...", prompt, "Editor", false, GEMINI_MODELS.PRO);
    if (text) updateProject({ ...project, architecture: { ...project.architecture, mainPlot: text } });
  };

  const handleBlender = async (mode: 'mix' | 'strict') => {
    if (blenderTags.length === 0 && !blenderInput) return alert("请先选择标签或输入脑洞");

    const baseInfo = `【题材标签】：${blenderTags.join(', ') || '无'}\n【脑洞补足】：${blenderInput || '无'}`;
    
    let prompt = "";
    
    // 【核心约束 - 禁止删除 (DO NOT DELETE)】
    // 灵感搅拌机规则：
    // 1. 定向构思 (Strict)：严格基于输入生成 1000 字左右的结构化大纲。
    // 2. 疯狂搅拌 (Mix)：发散思维，生成 3 个反套路脑洞。
    
    if (mode === 'strict') {
        prompt = `
        ${baseInfo}
        
        【任务】：请基于上述题材标签和用户脑洞，扩充并构思一份完整的小说核心创意。
        
        【核心约束 - 禁止删除 (DO NOT DELETE)】：
        1. **严格定向**：必须紧扣用户给定的标签和脑洞，不得随意发散偏题。
        2. **字数要求**：内容详实，总字数在 1000 字左右。
        3. **结构要求**：
           - 【核心梗概】：一句话讲清楚这本小说讲什么。
           - 【世界观设定】：简要的背景、力量体系或特殊规则。
           - 【主角人设】：姓名、性格、金手指/特殊能力、核心驱动力。
           - 【核心冲突】：主要矛盾点和爽点。
           - 【开篇切入】：前三章的大致走向。
        `;
    } else {
        prompt = `
        ${baseInfo}
        
        【任务】：请将上述元素放入“灵感搅拌机”，进行疯狂的化学反应，生成 3 个脑洞大开的创意方案。
        
        【核心约束 - 禁止删除 (DO NOT DELETE)】：
        1. **发散思维**：不要局限于标签的字面意思，寻找它们之间反直觉的结合点。
        2. **反套路**：拒绝陈词滥调，设想最离谱、最有趣的发展方向。
        3. **输出格式**：提供 3 个方案，每个方案包含【概念High Concept】、【核心反转】、【趣味性分析】。
        `;
    }

    const text = await runAI(
        mode === 'strict' ? "定向构思中..." : "疯狂搅拌灵感...", 
        prompt, 
        "Creative Director", 
        false, 
        GEMINI_MODELS.PRO
    );
    
    if (text) { updateProject({ ...project, idea: text }); setShowBlender(false); }
  };

  const handleDeconstruct = async () => {
    const input = deconstructMode === 'search' ? bookSearchName : fileContent;
    if (!input) return alert(deconstructMode === 'search' ? "请输入书名" : "请先上传或输入内容");
    
    const prompt = `深度拆解以下作品的架构 DNA：\n"""${input}"""\n任务：从节奏、冲突、金手指维度进行分析。中文。`;
    const text = await runAI("拆解中...", prompt, "Plot Analyst", false, GEMINI_MODELS.PRO);
    if (text) setAnalysisResult(text);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading("正在解析文稿内容...");
    try {
        let text = "";
        if (file.name.endsWith('.docx')) {
            const arrayBuffer = await file.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            text = result.value;
        } else {
            text = await file.text();
        }
        setFileContent(text);
        setDeconstructMode('file');
        alert("文件解析成功！");
    } catch (err: any) {
        alert("文件解析失败：" + err.message);
    } finally {
        setLoading(null);
        if (e.target) e.target.value = ''; 
    }
  };

  const handleAdaptation = async () => {
    if (!analysisResult) return alert("请先进行拆解");
    const prompt = `基于拆解 DNA："""${analysisResult}"""\n目标标签：${adaptationTags.join(',')}\n自定义：${adaptationInput}\n任务：适配重构。中文。`;
    const text = await runAI("适配中...", prompt, "Creative Director", false, GEMINI_MODELS.PRO);
    if (text) setAdaptedResult(text);
  };

  const generateTimelineNodes = async () => {
    const blocks = (project.architecture.plotBlocks || []).map(b => `[主线-进度${b.progress}%] ${b.content}`).join('\n\n');
    const quests = (project.architecture.sideQuests || []).map(q => `[支线-时期${q.period}] ${q.title}: ${q.process}`).join('\n\n');

    const prompt = `作为小说架构师，请将【主线进度模块】与【支线任务】进行有机融合，梳理出一条按时间顺序发展的完整剧情时间线。
    
    【主线素材】：
    ${blocks}
    
    【支线素材】：
    ${quests}
    
    【任务】：
    1. 识别主线与支线的插入点。
    2. 生成关键时间节点列表。
    
    返回 JSON 数组，每个对象包含：
    - timePoint: 时间点/进度 (如 "进度5% 宗门大比前夕")
    - location: 地点
    - event: 核心事件简述 (明确主线或支线事件)`;
    const text = await runAI("梳理时间线...", prompt, "Analyst", true, GEMINI_MODELS.PRO);
    const data = safeJsonParse(text);
    if (Array.isArray(data)) {
       const newNodes = data.map((n: any, i: number) => ({ ...n, id: Date.now() + i }));
       updateProject({ ...project, architecture: { ...project.architecture, timelineNodes: newNodes } });
    }
  };

  const addTimelineNode = () => {
    const newNode: TimelineNode = { id: Date.now(), timePoint: "新时间点", location: "新地点", event: "新事件" };
    updateProject({ ...project, architecture: { ...project.architecture, timelineNodes: [...(project.architecture.timelineNodes || []), newNode] } });
  };

  const moveTimelineNode = (idx: number, direction: 'left' | 'right') => {
    const nodes = [...(project.architecture.timelineNodes || [])];
    if (direction === 'left' && idx > 0) [nodes[idx], nodes[idx - 1]] = [nodes[idx - 1], nodes[idx]];
    else if (direction === 'right' && idx < nodes.length - 1) [nodes[idx], nodes[idx + 1]] = [nodes[idx + 1], nodes[idx]];
    updateProject({ ...project, architecture: { ...project.architecture, timelineNodes: nodes } });
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 px-2 md:px-0">
      <div className="bg-white p-6 rounded-xl border shadow-sm flex flex-col transition-all">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold flex items-center gap-2 text-slate-800 text-lg"><Sparkles className="text-indigo-500" size={24}/> 核心灵感 (Core Inspiration)</h3>
          <div className="flex gap-2">
            <Button variant="thinking" size="md" onClick={() => setShowDeconstruct(true)}><Target size={16}/> 热书拆解</Button>
            <Button variant="gold" size="md" onClick={() => setShowBlender(true)}><Shuffle size={16}/> 灵感搅拌机</Button>
            {hasContent && <Button onClick={generateArchitecture} size="md">重新生成架构</Button>}
          </div>
        </div>
        <textarea className="w-full p-4 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none min-h-[150px] font-serif" placeholder="在此输入您的小说创意..." value={project.idea || ""} onChange={e => updateProject({...project, idea: e.target.value})}/>
        {!hasContent && <div className="flex justify-center mt-6"><Button onClick={generateArchitecture} disabled={!project.idea} size="lg" className="px-16 py-4 text-xl font-bold"><Wand2 size={24}/> 构建初始架构</Button></div>}
      </div>

      {hasContent && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-xl border shadow-sm h-[520px] flex flex-col overflow-hidden">
                <div className="flex justify-between items-center mb-3">
                    <h4 className="font-bold flex gap-2 items-center text-slate-700"><Globe size={18}/> 世界观快览</h4>
                    <Button size="sm" variant="thinking" onClick={generateAllWorldFields} className="text-[10px] py-1">AI 一键联想生成</Button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar pr-2">
                    {ALL_BIBLE_KEYS.map(k => (
                        <div key={k} className="p-3 bg-slate-50 rounded-lg border group relative">
                            <span className="text-[10px] font-bold text-slate-400 block mb-1 uppercase">{BIBLE_LABELS[k]}</span>
                            <textarea className="text-sm text-slate-700 w-full bg-transparent outline-none h-16 resize-none" value={(project.architecture.worldBible as any)?.[k] || ""} placeholder="点击右侧魔法棒生成..." onChange={e => updateProject({...project, architecture: {...project.architecture, worldBible: { ...project.architecture.worldBible, [k]: e.target.value } as any}})}/>
                            <button onClick={() => generateWorldField(k, BIBLE_LABELS[k])} className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 text-indigo-500"><Sparkles size={12}/></button>
                        </div>
                    ))}
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border shadow-sm h-[520px] flex flex-col">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="font-bold flex gap-2 items-center text-slate-700"><Users size={18}/> 角色矩阵</h4>
                  <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-lg border">
                    <input type="number" className="w-10 bg-transparent text-xs font-bold text-center outline-none" value={charGenCount} onChange={e => setCharGenCount(parseInt(e.target.value) || 1)}/>
                    <Button size="sm" variant="ghost" onClick={generateCharactersBulk}><Wand2 size={14}/></Button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar pr-2 pb-4">
                    {project.characterList.map((c, idx) => (
                        <div key={c.id} className="p-3 bg-white border rounded-lg flex flex-col gap-2 group relative shadow-sm">
                            <div className="flex gap-3">
                                <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-400 shrink-0"><Users size={18}/></div>
                                <div className="flex-1 min-w-0 pr-12">
                                    <div className="flex items-center gap-2">
                                        <input className="font-bold text-sm bg-slate-50 px-1.5 py-0.5 rounded outline-none w-24" value={c.name} onChange={e => {const n = [...project.characterList]; n[idx].name = e.target.value; updateProject({...project, characterList: n});}}/> 
                                        <input className="text-[10px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded outline-none w-20" value={c.role} onChange={e => {const n = [...project.characterList]; n[idx].role = e.target.value; updateProject({...project, characterList: n});}}/>
                                    </div>
                                    <div className="flex items-center gap-2 mt-1">
                                      <Clock size={10} className="text-indigo-400 shrink-0"/>
                                      <input className="text-[10px] text-indigo-500 font-bold bg-transparent w-full outline-none italic" value={c.appearancePeriod || ""} placeholder="出场进度 (如: 10%)..." onChange={e => {const n = [...project.characterList]; n[idx].appearancePeriod = e.target.value; updateProject({...project, characterList: n});}}/>
                                    </div>
                                    <input className="text-[10px] text-slate-400 bg-transparent w-full outline-none mt-0.5" value={c.plotFunction} placeholder="剧情定位..." onChange={e => {const n = [...project.characterList]; n[idx].plotFunction = e.target.value; updateProject({...project, characterList: n});}}/>
                                </div>
                            </div>
                            <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100">
                                <button onClick={() => supplementCharacter(idx)} className="p-1.5 text-indigo-500 border rounded-full bg-white"><Wand2 size={14}/></button>
                                <button onClick={() => {const n=[...project.characterList]; n.splice(idx,1); updateProject({...project, characterList:n})}} className="p-1.5 text-red-400 border rounded-full bg-white"><Trash2 size={14}/></button>
                            </div>
                        </div>
                    ))}
                    <button onClick={() => updateProject({...project, characterList: [...project.characterList, {id: Date.now(), name: "新角色", role: "配角", traits: "", bio: "", plotFunction: "", imageUrl: "", appearancePeriod: ""}]})} className="w-full p-4 border-2 border-dashed border-slate-200 rounded-lg text-slate-400 text-sm hover:bg-slate-50 flex justify-center items-center gap-2"><Plus size={16}/> 添加人物</button>
                </div>
              </div>
           </div>

           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-xl border shadow-sm flex flex-col h-[600px]">
                    <div className="flex justify-between items-center mb-4">
                        <h4 className="font-bold flex items-center gap-2 text-slate-700"><Layers size={20}/> 1. 基础主线大纲</h4>
                        <Button size="sm" variant="ghost" onClick={optimizeMainPlot}>AI 自动构写</Button>
                    </div>
                    <textarea className="flex-1 w-full p-4 bg-slate-50 border rounded-xl outline-none text-sm font-serif resize-none" value={project.architecture.mainPlot || ""} onChange={e => updateProject({...project, architecture: {...project.architecture, mainPlot: e.target.value}})}/>
                </div>
                <div className="bg-white p-6 rounded-xl border shadow-sm flex flex-col h-[600px] relative">
                    <div className="flex justify-between items-center mb-4 shrink-0">
                        <h4 className="font-bold flex items-center gap-2 text-indigo-700"><LayoutGrid size={20}/> 2. 模块化详细架构 (20阶段)</h4>
                        <Button size="sm" variant="ghost" onClick={generateModularStructure}>智能生成全书架构</Button>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-4">
                        {(project.architecture.plotBlocks || []).map((block, idx) => (
                            <div key={block.id} className="bg-indigo-50/30 border border-indigo-100 rounded-lg p-3 group hover:border-indigo-300">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full">进度 {block.progress - 5}% - {block.progress}%</span>
                                    <Button size="sm" variant="ghost" className="text-xs h-6 px-2" onClick={() => optimizeBlock(idx)}><Maximize2 size={12}/> 深度扩充</Button>
                                </div>
                                <textarea className="w-full text-sm text-slate-700 bg-white/50 rounded p-2 outline-none resize-y min-h-[100px] font-serif" value={block.content} onChange={(e) => updateBlock(idx, e.target.value)} placeholder="剧情内容..."/>
                            </div>
                        ))}
                    </div>
                </div>
           </div>

           <div className="bg-white p-6 rounded-xl border shadow-sm">
                <div className="flex justify-between items-center mb-6">
                    <h4 className="font-bold flex items-center gap-2 text-slate-700"><ClipboardList size={20}/> 3. 支线任务 (深度管理)</h4>
                    <div className="flex gap-2">
                        <Button size="sm" onClick={addManualSideQuest} variant="secondary">添加</Button>
                        <Button size="sm" onClick={generateSideQuests} variant="secondary">批量推演</Button>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {project.architecture.sideQuests?.map((q, qIdx) => (
                        <div key={q.id} className="bg-slate-50 border rounded-xl p-4 relative group hover:shadow-md transition-shadow">
                            <div className="flex justify-between items-start mb-2">
                                <input className="font-bold text-sm text-slate-800 bg-transparent outline-none w-full" value={q.title} onChange={e => {const n = [...(project.architecture.sideQuests || [])]; n[qIdx].title = e.target.value; updateProject({...project, architecture: {...project.architecture, sideQuests: n}});}}/>
                                <div className="absolute top-3 right-3 flex gap-1 items-center bg-white/80 rounded-full px-1 border opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => moveSideQuest(qIdx, 'up')} disabled={qIdx === 0}><MoveUp size={12}/></button>
                                    <button onClick={() => moveSideQuest(qIdx, 'down')} disabled={qIdx === (project.architecture.sideQuests?.length || 0) - 1}><MoveDown size={12}/></button>
                                    <button onClick={() => writeSideQuestWithAI(qIdx)} className="text-indigo-400 p-1"><Sparkles size={14}/></button>
                                    <button onClick={() => {const n = [...(project.architecture.sideQuests || [])]; n.splice(qIdx, 1); updateProject({...project, architecture: {...project.architecture, sideQuests: n}});}} className="text-red-300 p-1"><Trash2 size={14}/></button>
                                </div>
                            </div>
                            <div className="flex gap-2 mb-2">
                                <input 
                                    className="flex-1 text-[10px] bg-slate-100 border-none rounded px-2 py-1 outline-none text-slate-600 placeholder:text-slate-400" 
                                    placeholder="时间/进度 (如: 进度10% 金丹期)" 
                                    value={q.period || ""} 
                                    onChange={e => {const n = [...(project.architecture.sideQuests || [])]; n[qIdx].period = e.target.value; updateProject({...project, architecture: {...project.architecture, sideQuests: n}});}}
                                />
                                <input 
                                    className="flex-1 text-[10px] bg-slate-100 border-none rounded px-2 py-1 outline-none text-slate-600 placeholder:text-slate-400" 
                                    placeholder="发生地点" 
                                    value={q.location || ""} 
                                    onChange={e => {const n = [...(project.architecture.sideQuests || [])]; n[qIdx].location = e.target.value; updateProject({...project, architecture: {...project.architecture, sideQuests: n}});}}
                                />
                            </div>
                            <textarea className="text-[10px] text-slate-500 w-full bg-transparent outline-none resize-none h-16 mt-0" value={q.process} placeholder="包含起因、过程、结果..." onChange={e => {const n = [...(project.architecture.sideQuests || [])]; n[qIdx].process = e.target.value; updateProject({...project, architecture: {...project.architecture, sideQuests: n}});}}/>
                        </div>
                    ))}
                </div>
           </div>

           <div className="bg-white p-6 rounded-xl border shadow-sm">
                <div className="flex justify-between items-center mb-6">
                    <h4 className="font-bold flex items-center gap-2 text-slate-700"><GitCommit size={20} className="rotate-90 text-indigo-500"/> 4. 剧情时间线 (Timeline Map)</h4>
                    <div className="flex gap-2">
                        <Button size="sm" onClick={addTimelineNode} variant="secondary">添加节点</Button>
                        <Button size="sm" variant="thinking" onClick={generateTimelineNodes}>AI 梳理时间线</Button>
                    </div>
                </div>
                <div className="w-full overflow-x-auto pb-4 flex items-start px-4">
                    {project.architecture.timelineNodes?.map((node, i) => (
                        <div key={node.id} className="relative flex flex-col items-center group w-64 shrink-0">
                            {i < (project.architecture.timelineNodes?.length || 0) - 1 && <div className="absolute top-8 left-1/2 w-full h-1 bg-indigo-100 z-0"></div>}
                            <div className="z-10 w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center font-bold text-xs shadow-md mb-3 ring-4 ring-white">{i + 1}</div>
                            <div className="w-56 bg-white border rounded-xl p-3 shadow-sm hover:shadow-md transition-all z-10 relative">
                                <input className="text-xs font-bold text-slate-700 bg-transparent outline-none w-full mb-1" value={node.timePoint} onChange={e => {const n = [...(project.architecture.timelineNodes || [])]; n[i].timePoint = e.target.value; updateProject({ ...project, architecture: { ...project.architecture, timelineNodes: n } });}}/>
                                <textarea className="w-full text-[10px] text-slate-500 bg-slate-50 rounded p-2 outline-none h-16" value={node.event} onChange={e => {const n = [...(project.architecture.timelineNodes || [])]; n[i].event = e.target.value; updateProject({ ...project, architecture: { ...project.architecture, timelineNodes: n } });}}/>
                                <div className="absolute -top-2 -right-2 flex gap-1 opacity-0 group-hover:opacity-100">
                                    <button onClick={() => moveTimelineNode(i, 'left')} disabled={i===0} className="p-1 bg-white border rounded shadow-sm"><ArrowUp size={10} className="-rotate-90"/></button>
                                    <button onClick={() => moveTimelineNode(i, 'right')} disabled={i===(project.architecture.timelineNodes?.length||0)-1} className="p-1 bg-white border rounded shadow-sm"><ArrowDown size={10} className="-rotate-90"/></button>
                                    <button onClick={() => {const n = [...(project.architecture.timelineNodes || [])]; n.splice(i, 1); updateProject({ ...project, architecture: { ...project.architecture, timelineNodes: n } });}} className="p-1 bg-white border rounded shadow-sm"><Trash2 size={10}/></button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
           </div>

           <div className="flex justify-center pb-12 pt-6">
              <Button size="lg" variant="success" className="px-16 py-4 text-xl shadow-lg" onClick={() => setActiveStep(2)}>下一步：编排章节 <ChevronRight size={24}/></Button>
           </div>
        </div>
      )}

      <Modal isOpen={showBlender} onClose={() => setShowBlender(false)} title="灵感搅拌机 (Idea Blender)">
        <div className="space-y-6">
            <TagSelector label="选择核心题材/风格" options={GENRES} selected={blenderTags} onChange={setBlenderTags} max={5} />
            <textarea className="w-full p-3 bg-slate-50 border rounded-lg text-sm h-24 outline-none" placeholder="脑洞补足..." value={blenderInput} onChange={e => setBlenderInput(e.target.value)}/>
            <div className="flex gap-3 pt-2">
                <Button variant="gold" className="flex-1 py-3" onClick={() => handleBlender('mix')}><Shuffle size={18}/> 疯狂搅拌</Button>
                <Button variant="primary" className="flex-1 py-3" onClick={() => handleBlender('strict')}><Wand2 size={18}/> 定向构思</Button>
            </div>
        </div>
      </Modal>

      <Modal isOpen={showDeconstruct} onClose={() => setShowDeconstruct(false)} title="热书拆解与题材适配">
        <div className="space-y-6">
            <div className="flex bg-slate-100 p-1 rounded-lg">
                <button onClick={() => setDeconstructMode('search')} className={`flex-1 py-1.5 text-xs rounded-md transition-all ${deconstructMode === 'search' ? 'bg-white shadow font-bold' : 'text-slate-500'}`}>名著/热书检索</button>
                <button onClick={() => setDeconstructMode('file')} className={`flex-1 py-1.5 text-xs rounded-md transition-all ${deconstructMode === 'file' ? 'bg-white shadow font-bold' : 'text-slate-500'}`}>上传本地文稿</button>
            </div>

            {deconstructMode === 'search' ? (
                <div className="flex gap-2">
                    <input className="flex-1 border p-2.5 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500" placeholder="输入要拆解的书名..." value={bookSearchName} onChange={e => setBookSearchName(e.target.value)} />
                    <Button onClick={handleDeconstruct}><Search size={18}/> 拆解</Button>
                </div>
            ) : (
                <div className="space-y-3">
                    <div onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-all">
                        <Upload size={24} className="text-slate-400 mb-2"/>
                        <span className="text-sm text-slate-500">点击上传文档 (.txt, .docx, .md)</span>
                        <input type="file" ref={fileInputRef} className="hidden" accept=".txt,.md,.docx" onChange={handleFileUpload} />
                    </div>
                    {fileContent && <div className="text-[10px] text-slate-400 truncate italic">已加载内容: {fileContent.slice(0, 50)}...</div>}
                    <Button className="w-full" onClick={handleDeconstruct} disabled={!fileContent}><Scissors size={18}/> 开始拆解</Button>
                </div>
            )}

            {analysisResult && (
                <div className="space-y-4 animate-in fade-in">
                    <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                        <h5 className="font-bold text-indigo-900 text-sm flex items-center gap-2 mb-2"><BookOpen size={16}/> 架构拆解结果</h5>
                        <div className="text-xs text-indigo-800 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto custom-scrollbar">{analysisResult}</div>
                    </div>
                    
                    <div className="p-4 border rounded-xl space-y-4">
                        <h5 className="font-bold text-slate-800 text-sm flex items-center gap-2"><GitBranch size={16} className="text-indigo-500"/> 题材适配重构</h5>
                        <TagSelector label="选择目标题材标签" options={GENRES} selected={adaptationTags} onChange={setAdaptationTags} max={3} />
                        <textarea className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm h-24 outline-none" placeholder="自定义魔改需求..." value={adaptationInput} onChange={e => setAdaptationInput(e.target.value)}/>
                        <Button variant="warning" className="w-full" onClick={handleAdaptation}>生成适配方案</Button>
                    </div>
                </div>
            )}

            {adaptedResult && (
                <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                    <h5 className="font-bold text-emerald-900 text-sm flex items-center gap-2 mb-2"><Zap size={16}/> 适配方案完成</h5>
                    <div className="text-xs text-emerald-800 whitespace-pre-wrap mb-4">{adaptedResult}</div>
                    <Button variant="success" className="w-full" onClick={() => { updateProject({...project, idea: adaptedResult}); setShowDeconstruct(false); }}>应用到灵感</Button>
                </div>
            )}
        </div>
      </Modal>
    </div>
  );
};
