
export interface Character {
  id: number;
  name: string;
  role: string;
  plotFunction: string; 
  traits: string;
  bio: string;
  imageUrl: string;
  appearancePeriod?: string; // 出场时期
}

export interface WorldBible {
  time: string;
  location: string;
  rules: string;
  socialStructure?: string; 
  powerSystem?: string;     
  mapStructure?: string;    
}

export interface KeyMilestone {
  id: number;
  type: 'dungeon' | 'sect' | 'location' | 'growth' | 'other';
  name: string;
  description: string;
  expectedChapterRange?: string; 
  progressPercentage?: number; // 剧情推进度百分比
}

export interface TimelineNode {
  id: number;
  timePoint: string;
  location: string;
  event: string;
}

export interface SideQuest {
  id: number;
  title: string;
  period: string; // 发生时期
  location: string; 
  origin: string; 
  process: string; 
  rewardOrImpact: string; 
  associatedCharacters: string[]; 
}

export interface PlotBlock {
  id: number;
  progress: number; // 5, 10, 15 ... 100
  content: string;
}

export interface Architecture {
  worldBible?: WorldBible;
  mainPlot?: string;
  plotStructure?: string; 
  plotBlocks?: PlotBlock[]; // 20个模块化剧情块
  sideQuests?: SideQuest[]; 
  timeline?: string;
  keyMilestones?: KeyMilestone[]; 
  timelineNodes?: TimelineNode[];
}

export interface Chapter {
  id: number;
  title: string;
  summary: string;
  writingGuidance?: string; 
}

export interface MimicrySettings {
  active: boolean;
  name: string;
  customStylePrompt?: string; 
  analyzedStyle?: string; 
}

export type LLMProvider = 'gemini' | 'deepseek' | 'qwen' | 'openai';

export interface LLMConfig {
  provider: LLMProvider;
  model: string;
  apiKey?: string;
  baseUrl?: string; 
}

export interface ProjectSettings {
  styles: string[];
  tones: string[];
  mimicry?: MimicrySettings; 
  forbiddenWords?: string; 
  targetWords?: number;    
  llmConfig?: LLMConfig;
}

export interface Project {
  id: string;
  title: string;
  lastModified: number;
  idea: string;
  currentStep: number;
  plotProgress: number; 
  totalChaptersEst?: number; 
  architecture: Architecture;
  characterList: Character[];
  chapters: Chapter[];
  content: Record<number, string>; 
  summaries?: Record<number, string>; 
  rollingSummary?: string; 
  settings: ProjectSettings;
}

export const GENRES = [
  "穿越", "重生", "系统", "无限流", "修仙", "高武", "末世", "赛博朋克", 
  "克苏鲁", "宫斗", "甜宠", "大女主", "无敌流", "迪化流", "规则怪谈", 
  "穿书", "种田", "悬疑刑侦", "惊悚", "星际", "西幻", "洪荒", "娱乐明星",
  "虐恋", "追妻火葬场", "破镜重圆", "替身", "白月光", "青梅竹马", 
  "豪门世家", "先婚后爱", "暗恋", "救赎", "病娇", "团宠", "萌宝",
  "校园", "职场", "年代", "玄学", "直播", "电竞", "网游", "美食", 
  "鉴宝", "神医", "古武", "都市异能",
  "快穿", "女配", "反派", "炮灰逆袭", "马甲", "群像", "双强",
  "ABO", "哨向", "兽世", "灵异", "武侠", "机甲", "废土"
];

export const WRITING_STYLES = [
  "小白文(通俗/快节奏)", "老白文(老练/重逻辑)", "华丽辞藻(唯美)", "极简主义(冷硬)", 
  "史书笔法(厚重)", "轻小说(日系/吐槽)", "意识流(心理)", "古风古韵", "翻译腔", "电影镜头感"
];

export const STORY_TONES = [
  "热血", "悲剧", "喜剧", "煽情/虐心", "悬疑/惊悚", "治愈/温馨", 
  "暗黑/压抑", "轻松/沙雕", "史诗/宏大", "诡异/克系", "现实/讽刺", "甜宠/发糖"
];

export const PRESET_WRITERS = [
  "鲁迅", "金庸", "古龙", "张爱玲", "沈从文", "王小波", "钱钟书",
  "海明威", "加西亚·马尔克斯", "卡夫卡", "J.K.罗琳", "阿加莎·克里斯蒂",
  "洛夫克拉夫特(克苏鲁)", "江南", "猫腻", "乌贼(爱潜水的乌贼)"
];

export interface ModelOption {
  id: string;
  name: string;
  desc: string;
}

export const PROVIDER_DEFAULTS: Record<LLMProvider, { model: string; baseUrl: string }> = {
  gemini: { model: 'gemini-3-flash-preview', baseUrl: '' },
  deepseek: { model: 'deepseek-chat', baseUrl: 'https://api.deepseek.com' },
  qwen: { model: 'qwen-max', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  openai: { model: 'gpt-4o', baseUrl: 'https://api.openai.com/v1' }
};

export const PROVIDER_MODELS: Record<LLMProvider, ModelOption[]> = {
  gemini: [
    { id: 'gemini-3-flash-preview', name: 'Gemini 3.0 Flash', desc: '极致速度与性能，适合快速生成创意与章节。' },
    { id: 'gemini-3-pro-preview', name: 'Gemini 3.0 Pro', desc: '最强逻辑推理，适合处理复杂设定与长篇大纲。' },
    { id: 'gemini-flash-latest', name: 'Gemini Flash Latest', desc: '最新稳定 Flash 模型，响应迅速。' },
    { id: 'gemini-flash-lite-latest', name: 'Gemini Flash Lite', desc: '极致轻量化，适合基础任务。' }
  ],
  deepseek: [
    { id: 'deepseek-chat', name: 'DeepSeek-V3', desc: '通用模型，速度极快，逻辑出色，性价比极高。' },
    { id: 'deepseek-reasoner', name: 'DeepSeek-R1', desc: '强化推理模型，适合处理极度复杂的剧情逻辑和架构。' }
  ],
  qwen: [
    { id: 'qwen-max', name: '通义千问-Max', desc: '阿里最强模型，知识库广博，中文处理能力顶尖。' },
    { id: 'qwen-plus', name: '通义千问-Plus', desc: '性能平衡，适合日常章节写作。' },
    { id: 'qwen-turbo', name: '通义千问-Turbo', desc: '极速响应，适合灵感激发。' }
  ],
  openai: [
    { id: 'gpt-4o', name: 'GPT-4o', desc: 'OpenAI 旗舰全能模型，全方位顶尖表现。' },
    { id: 'gpt-4o-mini', name: 'GPT-4o-mini', desc: '快速廉价，适合大批量草稿生成。' },
    { id: 'o1-preview', name: 'o1-preview', desc: '推理性能之王，擅长长程逻辑规划。' }
  ]
};
