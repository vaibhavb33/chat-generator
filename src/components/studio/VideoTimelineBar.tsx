'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  detectVideoCapabilities,
  exportAnimatedChatVideo,
  type VideoExportResult,
} from '@/core/export/videoExporter';
import { getActiveConversation, useStudioStore } from '@/core/store/useStudioStore';

export function VideoTimelineBar() {
  const project = useStudioStore((s) => s.project);
  const ui = useStudioStore((s) => s.ui);
  const playTimeline = useStudioStore((s) => s.playTimeline);
  const pauseTimeline = useStudioStore((s) => s.pauseTimeline);
  const resetTimeline = useStudioStore((s) => s.resetTimeline);
  const stepTimelineForward = useStudioStore((s) => s.stepTimelineForward);
  const setTimelineVisibleCount = useStudioStore((s) => s.setTimelineVisibleCount);
  const setTimelineDelayMs = useStudioStore((s) => s.setTimelineDelayMs);
  const setTypingPreview = useStudioStore((s) => s.setTypingPreview);
  const updateVideoOptions = useStudioStore((s) => s.updateVideoOptions);

  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStage, setExportStage] = useState('');
  const [videoResult, setVideoResult] = useState<VideoExportResult | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const conv = getActiveConversation(project);
  const total = Math.max(1, conv.messages.length);
  const visible = Math.min(ui.timelineVisibleCount, total);
  const activeStepMsg = conv.messages[Math.max(0, visible - 1)];
  const videoOpts = project.timeline.videoOptions;

  const caps = useMemo(() => detectVideoCapabilities(), []);

  useEffect(() => {
    const previewUrl = videoResult?.previewUrl;
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [videoResult?.previewUrl]);

  useEffect(() => {
    if (!ui.isPlayingTimeline) return;
    const timer = setInterval(() => {
      stepTimelineForward();
    }, project.timeline.defaultMessageDelayMs);
    return () => clearInterval(timer);
  }, [ui.isPlayingTimeline, project.timeline.defaultMessageDelayMs, stepTimelineForward]);

  if (!ui.isTimelineOpen) return null;

  const handleVideoExport = async () => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsExportingVideo(true);
    setExportProgress(0);
    setExportStage('Preparing timeline...');
    setVideoResult(null);
    setVideoError(null);
    try {
      const res = await exportAnimatedChatVideo(
        project,
        (pct, stage) => {
          setExportProgress(pct);
          if (stage) setExportStage(stage);
        },
        { signal: controller.signal }
      );
      setVideoResult(res);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Video rendering interrupted.');
    } finally {
      abortControllerRef.current = null;
      setIsExportingVideo(false);
      setExportStage('');
    }
  };

  return (
    <div
      data-testid="video-timeline-bar"
      className="border-t border-slate-200 bg-white px-4 py-3 pb-20 dark:border-slate-800 dark:bg-slate-950"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={ui.isPlayingTimeline ? 'secondary' : 'gradient'}
            onClick={ui.isPlayingTimeline ? pauseTimeline : playTimeline}
          >
            {ui.isPlayingTimeline ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Play Story
              </>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={stepTimelineForward}
            aria-label="Step forward one message"
          >
            <StepForward className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={resetTimeline}
            aria-label="Reset timeline"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Step {visible} / {total}
          </span>
        </div>

        {/* Interactive Scrubber Track */}
        <div
          className="flex min-w-[140px] flex-1 items-center gap-1"
          role="group"
          aria-label="Message timeline steps"
        >
          {conv.messages.map((m, i) => {
            const active = i + 1 === visible;
            const revealed = i < visible;
            return (
              <button
                key={m.id}
                type="button"
                data-testid={`timeline-step-${i}`}
                onClick={() => setTimelineVisibleCount(i + 1)}
                aria-label={`Jump to step ${i + 1}: ${(m.text || m.type).slice(0, 32)}`}
                aria-pressed={active}
                title={`Step ${i + 1}: ${(m.text || m.type).slice(0, 40)}`}
                className={`h-2.5 flex-1 cursor-pointer rounded-full transition-all ${
                  active
                    ? 'bg-indigo-600 ring-2 ring-indigo-300 dark:ring-indigo-700'
                    : revealed
                      ? 'bg-indigo-400 hover:bg-indigo-500'
                      : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700'
                }`}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <label className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <span>Ratio:</span>
            <select
              aria-label="Video aspect ratio"
              value={videoOpts?.aspectRatio ?? '9:16'}
              onChange={(e) =>
                updateVideoOptions({
                  aspectRatio: e.target.value as '9:16' | '16:9' | '4:5' | '1:1',
                })
              }
              className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="9:16">9:16 Reels/Shorts</option>
              <option value="16:9">16:9 Landscape</option>
              <option value="4:5">4:5 Feed</option>
              <option value="1:1">1:1 Square</option>
            </select>
          </label>

          <label className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <span>Quality:</span>
            <select
              aria-label="Video resolution"
              value={videoOpts?.resolution ?? '1080p'}
              onChange={(e) =>
                updateVideoOptions({
                  resolution: e.target.value as '720p' | '1080p' | '1440p' | '4k',
                })
              }
              className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="720p">720p HD</option>
              <option value="1080p" disabled={!caps.supports1080p}>
                1080p Full HD
              </option>
              <option value="1440p" disabled={!caps.supports1440p}>
                {caps.supports1440p ? '1440p QHD' : '1440p (Unsupported)'}
              </option>
              <option value="4k" disabled={!caps.supports4K}>
                {caps.supports4K ? '4K Ultra HD' : '4K (Unsupported on device)'}
              </option>
            </select>
          </label>

          <label className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <span>FPS:</span>
            <select
              aria-label="Video frame rate"
              value={videoOpts?.fps ?? 30}
              onChange={(e) =>
                updateVideoOptions({ fps: Number(e.target.value) as 24 | 30 | 60 })
              }
              className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value={24}>24 FPS (Cinema)</option>
              <option value={30}>30 FPS</option>
              <option value={60} disabled={!caps.supports60Fps}>
                {caps.supports60Fps ? '60 FPS' : '60 FPS (Unsupported)'}
              </option>
            </select>
          </label>

          <label className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <span>Transition:</span>
            <select
              aria-label="Video transition effect"
              value={videoOpts?.transitionEffect ?? 'fade'}
              onChange={(e) =>
                updateVideoOptions({
                  transitionEffect: e.target.value as 'none' | 'fade' | 'slide',
                })
              }
              className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="fade">Fade</option>
              <option value="slide">Slide</option>
              <option value="none">Instant</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={videoOpts?.showKeyboard ?? false}
              onChange={(e) => updateVideoOptions({ showKeyboard: e.target.checked })}
            />
            Keyboard
          </label>

          <label className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={videoOpts?.simulateVoicePlayback ?? true}
              onChange={(e) =>
                updateVideoOptions({ simulateVoicePlayback: e.target.checked })
              }
            />
            Voice
          </label>

          <label className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={ui.isTypingPreview}
              onChange={(e) => setTypingPreview(e.target.checked)}
            />
            Typing
          </label>

          <label className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <span>BG:</span>
            <select
              aria-label="Video studio background"
              value={
                videoOpts?.backgroundCss ??
                'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #1e1b4b 100%)'
              }
              onChange={(e) => updateVideoOptions({ backgroundCss: e.target.value })}
              className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="linear-gradient(135deg, #0f172a 0%, #312e81 55%, #1e1b4b 100%)">
                Midnight
              </option>
              <option value="linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)">
                Sunset
              </option>
              <option value="linear-gradient(135deg, #064e3b 0%, #10b981 100%)">
                Emerald
              </option>
              <option value="linear-gradient(135deg, #0c4a6e 0%, #0284c7 100%)">
                Ocean
              </option>
            </select>
          </label>

          {activeStepMsg && (
            <label
              className="flex items-center gap-1 text-slate-600 dark:text-slate-300"
              title={`Custom reveal duration for step ${visible}`}
            >
              <span>Step ms:</span>
              <input
                type="number"
                aria-label="Step delay milliseconds"
                data-testid="step-delay-input"
                min={100}
                max={5000}
                step={50}
                value={
                  videoOpts?.perMessageDelays?.[activeStepMsg.id] ??
                  Math.max(140, Math.round(project.timeline.defaultMessageDelayMs / 3))
                }
                onChange={(e) => {
                  const val = Math.max(100, Math.min(5000, Number(e.target.value) || 300));
                  updateVideoOptions({
                    perMessageDelays: {
                      ...(videoOpts?.perMessageDelays ?? {}),
                      [activeStepMsg.id]: val,
                    },
                  });
                }}
                className="h-7 w-16 rounded border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
          )}

          <label className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <span>Pace:</span>
            <select
              aria-label="Timeline message pacing"
              value={project.timeline.defaultMessageDelayMs}
              onChange={(e) => setTimelineDelayMs(Number(e.target.value))}
              className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value={500}>Fast (0.5s)</option>
              <option value={900}>Natural (0.9s)</option>
              <option value={1500}>Slow (1.5s)</option>
            </select>
          </label>

          <Button
            type="button"
            size="sm"
            variant="gradient"
            onClick={() => void handleVideoExport()}
            disabled={isExportingVideo}
            data-testid="export-video-btn"
          >
            {isExportingVideo ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Rendering {exportProgress}%
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" /> Export Video
              </>
            )}
          </Button>
          {isExportingVideo && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="cancel-video-render-btn"
              onClick={() => abortControllerRef.current?.abort()}
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </Button>
          )}
        </div>
      </div>

      {caps.reasonIfLimited && (
        <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-300">
          {caps.reasonIfLimited}
        </p>
      )}

      {isExportingVideo && (
        <div
          data-testid="timeline-render-progress"
          role="progressbar"
          aria-valuenow={exportProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 space-y-1 rounded-lg border border-indigo-200 bg-indigo-50/50 px-3 py-2 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/30"
        >
          <div className="flex items-center justify-between font-medium text-indigo-900 dark:text-indigo-200">
            <span>{exportStage || 'Rendering animated video...'}</span>
            <span>{exportProgress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-indigo-200 dark:bg-indigo-900">
            <div
              className="h-full bg-indigo-600 transition-all duration-150"
              style={{ width: `${exportProgress}%` }}
            />
          </div>
        </div>
      )}

      {videoError && (
        <div
          role="alert"
          className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {videoError}
        </div>
      )}

      {videoResult && (
        <div
          data-testid="video-export-success"
          role="status"
          className="mt-2 space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <div className="flex items-center justify-between gap-2">
            <span>
              Exported <strong>{videoResult.filename}</strong> ({videoResult.widthPx}×
              {videoResult.heightPx}px @ {videoResult.fps}fps via {videoResult.method})
            </span>
            <button
              type="button"
              onClick={() => setVideoResult(null)}
              className="rounded px-1.5 py-0.5 text-[11px] font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
            >
              Dismiss
            </button>
          </div>
          {videoResult.previewUrl && videoResult.method !== 'animated_html_fallback' && (
            <video
              data-testid="rendered-video-player"
              controls
              playsInline
              muted
              src={videoResult.previewUrl}
              className="max-h-56 w-full rounded-md bg-slate-950 object-contain"
            />
          )}
        </div>
      )}
    </div>
  );
}
