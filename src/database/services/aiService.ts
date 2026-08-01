import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { generateId } from '../../shared/utils';
import { AIPlanVersion } from '../../shared/types/database';

const API_KEY_STORAGE_KEY = 'ai_api_key';
const BASE_URL_STORAGE_KEY = 'ai_base_url';
const MODEL_NAME_STORAGE_KEY = 'ai_model_name';
const PROVIDER_STORAGE_KEY = 'ai_provider';
const AI_REQUEST_TIMEOUT_MS = 90000;
const AI_TEST_TIMEOUT_MS = 12000;

export type AIProvider = 'kimi' | 'mimo' | 'minimax';

export interface AISettings {
  provider: AIProvider;
  baseUrl: string;
  modelName: string;
}

export const PROVIDERS: Record<
  AIProvider,
  { name: string; baseUrl: string; model: string; supportsImage: boolean }
> = {
  kimi: {
    name: 'Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'kimi-k2.6',
    supportsImage: true,
  },
  mimo: {
    name: 'MiMo',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'xiaomi/mimo-v2-omni',
    supportsImage: true,
  },
  minimax: {
    name: 'MiniMax',
    baseUrl: 'https://api.minimaxi.com/v1',
    model: 'MiniMax-M2.5',
    supportsImage: false,
  },
};

export interface PlanRequest {
  userProfile: unknown;
  goalProfile: unknown;
  recentEvents: unknown[];
  weeklySummaries: unknown[];
  currentPlan: unknown | null;
  durationDays: number;
}

export interface PlanResponse {
  plan: any;
  dayPlans: any[];
}

export interface ImageAnalysisResult {
  description: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  items?: string[];
}

interface ChatCompletionResponse {
  choices?: {
    message?: {
      content?: string;
    };
  }[];
}

export class AIService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async saveSettings(settings: AISettings): Promise<void> {
    await SecureStore.setItemAsync(PROVIDER_STORAGE_KEY, settings.provider);
    await SecureStore.setItemAsync(BASE_URL_STORAGE_KEY, settings.baseUrl);
    await SecureStore.setItemAsync(MODEL_NAME_STORAGE_KEY, settings.modelName);
  }

  async getSettings(): Promise<AISettings | null> {
    const provider = (await SecureStore.getItemAsync(PROVIDER_STORAGE_KEY)) as AIProvider | null;
    const baseUrl = await SecureStore.getItemAsync(BASE_URL_STORAGE_KEY);
    const modelName = await SecureStore.getItemAsync(MODEL_NAME_STORAGE_KEY);

    if (!baseUrl || !modelName) {
      return null;
    }

    return { provider: provider || 'kimi', baseUrl, modelName };
  }

  async saveApiKey(apiKey: string): Promise<void> {
    await SecureStore.setItemAsync(API_KEY_STORAGE_KEY, apiKey);
  }

  async getApiKey(): Promise<string | null> {
    return await SecureStore.getItemAsync(API_KEY_STORAGE_KEY);
  }

  async testConnection(): Promise<{ ok: boolean; error?: string }> {
    const settings = await this.getSettings();
    const apiKey = await this.getApiKey();

    if (!settings || !apiKey) {
      return { ok: false, error: '未配置 AI 设置或 API Key。' };
    }

    try {
      const quickCheck = await this.requestChatCompletion(
        settings,
        apiKey,
        {
          model: settings.modelName,
          messages: [
            { role: 'system', content: 'You are a connection test assistant.' },
            { role: 'user', content: 'Reply with OK only.' },
          ],
          max_tokens: 8,
        },
        AI_TEST_TIMEOUT_MS
      );

      const ok = quickCheck.trim().length > 0;
      return { ok, error: ok ? undefined : 'AI 返回了空响应。' };
    } catch (error: any) {
      return { ok: false, error: error?.message || '连接失败。' };
    }
  }

  async analyzeImage(base64Image: string): Promise<ImageAnalysisResult> {
    const settings = await this.getSettings();
    const apiKey = await this.getApiKey();

    if (!settings || !apiKey) {
      throw new Error('AI is not configured. Add the provider settings and API key first.');
    }

    const providerConfig = PROVIDERS[settings.provider];
    if (!providerConfig.supportsImage) {
      throw new Error(
        `${providerConfig.name} does not support image analysis. Switch to a multimodal provider.`
      );
    }

    const imageUrl = `data:image/jpeg;base64,${base64Image}`;
    const body: Record<string, unknown> = {
      model: settings.modelName,
      messages: [
        {
          role: 'system',
          content: '你是食物识别助手。请只输出 JSON，并确保 description 与 items 使用简体中文。',
        },
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: imageUrl } },
            {
              type: 'text',
              text: '请分析这张食物图片，只返回 JSON，格式为 {"description":"","calories":0,"protein":0,"carbs":0,"fat":0,"items":[""]}。description 和 items 必须是简体中文。',
            },
          ],
        },
      ],
    };

    if (settings.provider === 'mimo') {
      body.provider = { require_parameters: true };
    }

    const content = await this.requestChatCompletion(settings, apiKey, body);
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      return { description: content.trim() };
    }

    try {
      return JSON.parse(jsonMatch[0]) as ImageAnalysisResult;
    } catch {
      return { description: content.trim() };
    }
  }

  async generatePlan(request: PlanRequest): Promise<PlanResponse> {
    const settings = await this.getSettings();
    const apiKey = await this.getApiKey();

    if (!settings || !apiKey) {
      throw new Error('AI is not configured. Complete AI settings first.');
    }

    const content = await this.requestChatCompletion(settings, apiKey, {
      model: settings.modelName,
      messages: [
        { role: 'system', content: this.getSystemPrompt() },
        { role: 'user', content: this.buildPlanPrompt(request) },
      ],
    });

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('AI did not return valid JSON, so plan generation was stopped.');
    }

    return this.validatePlanResponse(JSON.parse(jsonMatch[0]));
  }

  private getSystemPrompt(): string {
    return '你是健身计划 AI。请根据用户资料生成安全、具体、可执行的训练计划，并始终返回有效 JSON。';
  }

  private buildPlanPrompt(request: PlanRequest): string {
    return `请为以下用户生成 ${request.durationDays} 天训练计划。
用户资料：${JSON.stringify(request.userProfile, null, 2)}
目标：${JSON.stringify(request.goalProfile, null, 2)}
${request.currentPlan ? `当前计划：${JSON.stringify(request.currentPlan, null, 2)}` : ''}

只返回 JSON，格式如下：
{
  "plan": {
    "title": "计划标题",
    "duration_days": ${request.durationDays},
    "goal_focus": "目标摘要",
    "coach_note": "总体建议"
  },
  "day_plans": [
    {
      "plan_date": "YYYY-MM-DD",
      "focus_type": "upper_body/lower_body/full_body/run/recovery/rest",
      "target_duration_min": 45,
      "calorie_target_kcal": 2000,
      "protein_target_g": 150,
      "water_target_ml": 2500,
      "coach_note": "当天建议",
      "run_target_json": { "distance_km": 5, "pace_target": "6:30-7:00" },
      "workout_items_json": [
        {
          "name": "哑铃飞鸟",
          "category": "strength",
          "sets": 4,
          "reps_text": "10-12",
          "weight_hint": "中等重量",
          "rest_sec": 75,
          "note": "最后两组接近吃力"
        }
      ]
    }
  ]
}

要求：
- 非 run / recovery / rest 日必须包含详细的 workout_items_json。
- 每个力量训练日至少安排 4 个动作。
- 动作名称、说明、coach_note 必须全部使用简体中文。
- 动作要适合家庭或常见健身房环境，方便用户逐项打卡。
- 不要输出 JSON 以外的任何解释。`;
  }

  private validatePlanResponse(data: any): PlanResponse {
    if (!data?.plan || !Array.isArray(data?.day_plans)) {
      throw new Error('Invalid AI plan format: missing plan or day_plans.');
    }

    return {
      plan: data.plan,
      dayPlans: data.day_plans,
    };
  }

  private async requestChatCompletion(
    settings: AISettings,
    apiKey: string,
    body: Record<string, unknown>,
    timeoutMs: number = AI_REQUEST_TIMEOUT_MS
  ): Promise<string> {
    const response = await this.fetchWithTimeout(
      `${settings.baseUrl}/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
      timeoutMs
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI request failed (${response.status}): ${this.truncateError(errorText)}`);
    }

    const data = (await response.json()) as ChatCompletionResponse;
    const content = data.choices?.[0]?.message?.content;
    if (!content || !content.trim()) {
      throw new Error('AI returned an empty response.');
    }

    return content;
  }

  private async fetchWithTimeout(
    url: string,
    options: RequestInit,
    timeoutMs: number
  ): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        throw new Error(`AI request timed out after ${Math.round(timeoutMs / 1000)} seconds.`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  private truncateError(message: string): string {
    const normalized = message.replace(/\s+/g, ' ').trim();
    return normalized.length <= 180 ? normalized : `${normalized.slice(0, 177)}...`;
  }

  async savePlanVersion(
    userId: string,
    eventType: 'initial_plan' | 'adjustment' | 'weekly_replan',
    requestContext: any,
    response: PlanResponse,
    relatedPlanId: string | null
  ): Promise<AIPlanVersion> {
    const id = generateId();
    const now = new Date().toISOString();
    const settings = await this.getSettings();

    const version: AIPlanVersion = {
      id,
      user_id: userId,
      related_plan_id: relatedPlanId,
      related_previous_plan_id: null,
      event_type: eventType,
      request_context_json: JSON.stringify(requestContext),
      response_schema_kind: 'workout_plan',
      response_schema_version: '1.0',
      raw_response_text: JSON.stringify(response),
      validated_response_json: JSON.stringify(response),
      accepted: 1,
      model_name: settings?.modelName || null,
      created_at: now,
      updated_at: now,
    };

    await this.db.runAsync(
      `INSERT INTO ai_plan_version (id, user_id, related_plan_id, related_previous_plan_id, event_type,
        request_context_json, response_schema_kind, response_schema_version, raw_response_text,
        validated_response_json, accepted, model_name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        version.id,
        version.user_id,
        version.related_plan_id,
        version.related_previous_plan_id,
        version.event_type,
        version.request_context_json,
        version.response_schema_kind,
        version.response_schema_version,
        version.raw_response_text,
        version.validated_response_json,
        version.accepted,
        version.model_name,
        version.created_at,
        version.updated_at,
      ]
    );

    return version;
  }
}
