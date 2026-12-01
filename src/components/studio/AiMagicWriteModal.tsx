'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, Sparkles, Wand2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { useStudioStore } from '@/core/store/useStudioStore';
import { LOCALES } from '@/core/i18n/locales';

type AiMode =
  | 'whatsapp'
  | 'group'
  | 'instagram_dm'
  | 'captions'
  | 'comments'
  | 'stories'
  | 'text_messages';

interface GeneratedDraft {
  title?: string;
  caption?: string;
  participants: Array<{ name: string; isSelf: boolean }>;
  messages: Array<{ speaker: string; text: string; timestampLabel: string }>;
}

function defaultModeForPlatform(platformId: string): AiMode {
  if (platformId === 'whatsapp-group-chat') return 'group';
  if (platformId === 'instagram-dm') return 'instagram_dm';
  if (platformId === 'instagram-post') return 'captions';
  if (platformId === 'instagram-story') return 'stories';
  if (platformId === 'imessage' || platformId === 'android-messages') return 'text_messages';
  return 'whatsapp';
}

export function AiMagicWriteModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const platformId = useStudioStore((s) => s.project.platformId);
  const applyAiScriptResult = useStudioStore((s) => s.applyAiScriptResult);

  const [selectedMode, setSelectedMode] = useState<AiMode | null>(null);
  const mode = selectedMode ?? defaultModeForPlatform(platformId);
  const [scenario, setScenario] = useState(
    'Two coworkers planning a surprise coffee launch campaign and debating whether to wake up at 5 AM.'
  );
  const [participantCount, setParticipantCount] = useState(2);
  const [length, setLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [tone, setTone] = useState<
    'funny' | 'romantic' | 'professional' | 'casual' | 'dramatic' | 'sarcastic' | 'friendly' | 'marketing'
  >('funny');
  const [language, setLanguage] = useState('English');
  const [messageStyle, setMessageStyle] = useState('Natural texting with short replies');
  const [context, setContext] = useState('');
  const [insertMode, setInsertMode] = useState<'append' | 'replace'>('replace');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [configNotice, setConfigNotice] = useState<string | null>(null);
  const [draftPreview, setDraftPreview] = useState<GeneratedDraft | null>(null);
  const [serverStatus, setServerStatus] = useState<{
    configured: boolean;
    activeProvider: string | null;
    maxRequestsPerMinute: number;
    maxPromptChars: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void fetch('/api/ai/magic-write')
      .then((r) => r.json())
      .then((d: {
        configured?: boolean;
        activeProvider?: string | null;
        limits?: { maxRequestsPerMinute?: number; maxPromptChars?: number };
      }) => {
        if (cancelled) return;
        setServerStatus({
          configured: Boolean(d.configured),
          activeProvider: d.activeProvider ?? null,
          maxRequestsPerMinute: d.limits?.maxRequestsPerMinute ?? 15,
          maxPromptChars: d.limits?.maxPromptChars ?? 1000,
        });
      })
      .catch(() => {
        // Ignore non-fatal health prefetch errors
      });
    return () => {
      cancelled = true;
    };
  }, [open, platformId]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    setConfigNotice(null);
    setDraftPreview(null);

    try {
      const res = await fetch('/api/ai/magic-write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          scenario,
          participantCount,
          length,
          tone,
          language,
          messageStyle,
          context,
        }),
      });
      const data = (await res.json()) as {
        configured?: boolean;
        error?: string;
        result?: GeneratedDraft;
      };

      if (res.status === 503 || data.configured === false) {
        setConfigNotice(
          data.error ||
          'AI provider API key is not configured on the server (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`).'
        );
        return;
      }

      if (!res.ok || !data.result) {
        setErrorMsg(data.error || `Generation failed (HTTP ${res.status}).`);
        return;
      }

      setDraftPreview(data.result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error calling AI Magic Write.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInsertDraft = () => {
    if (!draftPreview) return;
    applyAiScriptResult(draftPreview, insertMode);
    setDraftPreview(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="ai-magic-write-modal"
        className="max-h-[90vh] max-w-lg overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-indigo-600" />
            AI Magic Write (100% Free)
          </DialogTitle>
          <DialogDescription>
            Generate fictional conversations, captions, comments, or social scripts and edit every message in the studio.
          </DialogDescription>
        </DialogHeader>

        {/* Transparent Technical Limits & Provider Status */}
        <div
          data-testid="ai-technical-limits"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Fair-Use Limits: {serverStatus?.maxRequestsPerMinute ?? 15} req/min • Max {serverStatus?.maxPromptChars ?? 1000} chars • Zero credits
          </span>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            {serverStatus?.configured
              ? `Provider: ${serverStatus.activeProvider?.toUpperCase()}`
              : 'Server Key Needed'}
          </span>
        </div>

        <form onSubmit={handleGenerate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Content Format
              </span>
              <select
                aria-label="AI content format"
                value={mode}
                onChange={(e) => setSelectedMode(e.target.value as AiMode)}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="whatsapp">WhatsApp Chat</option>
                <option value="group">Group Conversation</option>
                <option value="instagram_dm">Instagram DM</option>
                <option value="captions">Social Media Captions</option>
                <option value="comments">Comment Thread</option>
                <option value="stories">Story Copy</option>
                <option value="text_messages">Fictional Text Messages</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">Tone</span>
              <select
                aria-label="AI tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as typeof tone)}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="funny">Funny</option>
                <option value="romantic">Romantic</option>
                <option value="professional">Professional</option>
                <option value="casual">Casual</option>
                <option value="dramatic">Dramatic</option>
                <option value="sarcastic">Sarcastic</option>
                <option value="friendly">Friendly</option>
                <option value="marketing">Marketing</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Scenario Prompt (Fictional Only — No Real Impersonation)
            </span>
            <Textarea
              aria-label="AI scenario prompt"
              value={scenario}
              onChange={(e) => setScenario(e.target.value)}
              rows={3}
              required
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Participants
              </span>
              <Input
                type="number"
                min={2}
                max={8}
                value={participantCount}
                onChange={(e) => setParticipantCount(Math.max(2, Math.min(8, Number(e.target.value) || 2)))}
                className="h-8 text-xs"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">Length</span>
              <select
                aria-label="Conversation length"
                value={length}
                onChange={(e) => setLength(e.target.value as typeof length)}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="short">Short (4 msgs)</option>
                <option value="medium">Medium (6 msgs)</option>
                <option value="long">Long (12 msgs)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">Language</span>
              <select
                aria-label="AI generation language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
              >
                {Object.values(LOCALES).map((loc) => (
                  <option key={loc.code} value={loc.label}>
                    {loc.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Message Style
              </span>
              <Input
                value={messageStyle}
                onChange={(e) => setMessageStyle(e.target.value)}
                className="h-8 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Extra Context
              </span>
              <Input
                value={context}
                placeholder="Optional character traits..."
                onChange={(e) => setContext(e.target.value)}
                className="h-8 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Insert Mode
              </span>
              <select
                aria-label="AI script insert mode"
                value={insertMode}
                onChange={(e) => setInsertMode(e.target.value as 'replace' | 'append')}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="replace">Replace Chat</option>
                <option value="append">Append to Chat</option>
              </select>
            </label>
          </div>

          {configNotice && (
            <div
              data-testid="ai-config-required-notice"
              role="status"
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{configNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          {draftPreview && (
            <div
              data-testid="ai-generated-draft-preview"
              className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Generated Draft ({draftPreview.messages.length} items)
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="gradient"
                  data-testid="ai-insert-draft-btn"
                  onClick={handleInsertDraft}
                >
                  {insertMode === 'append' ? 'Append into Editor' : 'Insert into Editor'}
                </Button>
              </div>
              {draftPreview.caption && (
                <p className="rounded bg-white/80 p-2 text-[11px] text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <strong>Caption:</strong> {draftPreview.caption}
                </p>
              )}
              <div className="max-h-36 space-y-1 overflow-y-auto text-[11px]">
                {draftPreview.messages.map((m, idx) => (
                  <div key={idx} className="rounded bg-white/80 px-2 py-1 dark:bg-slate-900">
                    <strong>{m.speaker}:</strong> {m.text}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button
              type="submit"
              variant="gradient"
              disabled={isLoading}
              data-testid="ai-magic-generate-submit"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate Script
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
