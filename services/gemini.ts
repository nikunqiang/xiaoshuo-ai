
import { GoogleGenAI } from "@google/genai";
import { LLMConfig } from "../types";

export const GEMINI_MODELS = {
  FLASH: "gemini-3-flash-preview",
  PRO: "gemini-3-pro-preview",
  IMAGE: "gemini-2.5-flash-image"
};

export const callGemini = async (
  prompt: string,
  systemInstruction: string,
  isJson: boolean = false,
  modelId: string = GEMINI_MODELS.FLASH,
  temperature: number = 0.85,
  config?: LLMConfig
): Promise<string> => {
  const provider = config?.provider || 'gemini';

  if (provider === 'gemini') {
    try {
      const apiKey = config?.apiKey || process.env.API_KEY;
      if (!apiKey) {
        throw new Error("未检测到 API Key。请在设置中手动输入或确保环境变量已配置。");
      }

      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: modelId,
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          systemInstruction,
          temperature,
          // Gemini 3 Pro works best with application/json for structured output, 
          // but if it fails, we fall back.
          responseMimeType: isJson ? "application/json" : "text/plain",
        },
      });

      // Ensure we have a valid text response
      const text = response.text;
      if (!text) {
        throw new Error("Gemini returned empty response (possibly due to safety filter).");
      }

      return text;
    } catch (e: any) {
      console.error("Gemini API Error:", e);
      
      // Fallback for Pro model if it fails (500, 503, or Safety)
      if (modelId === GEMINI_MODELS.PRO) {
        console.warn("Pro model failed, retrying with Flash...");
        // Add a small delay before retry to handle transient rate limits
        await new Promise(resolve => setTimeout(resolve, 1000));
        return callGemini(prompt, systemInstruction, isJson, GEMINI_MODELS.FLASH, temperature, config);
      }
      throw new Error(`Gemini 错误: ${e.message || "未知错误"}`);
    }
  } else {
    // Retry logic for 3rd party providers (DeepSeek, Qwen, OpenAI)
    let retries = 2;
    while (retries >= 0) {
      try {
        const apiKey = config?.apiKey;
        const baseUrl = config?.baseUrl?.replace(/\/+$/, '');
        if (!apiKey || !baseUrl) throw new Error(`${provider} 需要 API Key 和 Base URL。`);

        // Special handling for DeepSeek Reasoner (R1)
        const isReasoner = modelId.toLowerCase().includes('reasoner') || modelId.toLowerCase().includes('r1');
        
        // Critical Fix for DeepSeek/OpenAI: When response_format is json_object, the word "JSON" must be in the messages.
        // Otherwise, API returns HTTP 400.
        let finalSys = systemInstruction;
        if (isJson && !isReasoner) {
           if (!finalSys.toLowerCase().includes('json') && !prompt.toLowerCase().includes('json')) {
              finalSys += " Please respond in valid JSON format.";
           }
        }

        const response = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          mode: 'cors', // Explicitly request CORS
          credentials: 'omit', // Do not send cookies
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: modelId,
            messages: [
              { role: 'system', content: finalSys },
              { role: 'user', content: prompt }
            ],
            temperature,
            // Disable strict JSON mode for Reasoner models as they output thinking traces first
            // Also some providers (like some DeepSeek V3 endpoints) might choke on json_object if prompt is vague, 
            // but we ensure prompt has "JSON".
            response_format: (isJson && !isReasoner) ? { type: 'json_object' } : undefined
          })
        });

        if (!response.ok) {
          const errText = await response.text();
          // If 5xx error or rate limit, throw to trigger retry
          if (response.status >= 500 || response.status === 429) {
             throw new Error(`HTTP ${response.status}: ${errText}`);
          }
          // For 4xx errors (client error), don't retry, just throw final
          throw new Error(`HTTP ${response.status}: ${errText}`);
        }
        
        const data = await response.json();
        return data.choices?.[0]?.message?.content || "";
      } catch (e: any) {
        console.error(`${provider} API Error (Attempt ${2 - retries + 1}):`, e);
        
        // Handle explicit network failures (CORS, offline, DNS) which usually manifest as "Failed to fetch"
        if (e instanceof TypeError && e.message.includes('Failed to fetch')) {
             if (retries === 0) throw new Error(`无法连接至 ${provider} API。原因可能是：\n1. 跨域限制 (CORS)：该 API 不支持浏览器直接访问。\n2. Base URL 错误：请确认 API 地址是否正确。\n3. 网络代理设置拦截。`);
        } else {
             if (retries === 0) throw new Error(`${provider} 错误: ${e.message}`);
        }

        retries--;
        await new Promise(resolve => setTimeout(resolve, 1500)); // Wait before retry
      }
    }
    return ""; // Should not reach here
  }
};

export const safeJsonParse = (text: string) => {
  if (!text) return null;
  
  // Clean up DeepSeek Reasoner's <think> tags if present
  // Handle case where </think> might be missing if truncated (using |$)
  let cleanText = text.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, "").trim();

  try {
    return JSON.parse(cleanText);
  } catch (e) {
    try {
      // Handle Markdown code blocks
      let markdownClean = cleanText.replace(/```json/gi, "").replace(/```/g, "").trim();
      return JSON.parse(markdownClean);
    } catch (e2) {
      // Last resort: extract substrings between { } or [ ]
      const start = cleanText.indexOf("{");
      const end = cleanText.lastIndexOf("}");
      if (start !== -1 && end !== -1) {
        try {
          return JSON.parse(cleanText.substring(start, end + 1));
        } catch (e3) {
          const startArr = cleanText.indexOf("[");
          const endArr = cleanText.lastIndexOf("]");
          if (startArr !== -1 && endArr !== -1) {
            try {
              return JSON.parse(cleanText.substring(startArr, endArr + 1));
            } catch (e4) {}
          }
        }
      }
    }
  }
  return null;
};
