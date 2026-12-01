'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Eye,
  FileCode2,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import {
  BUILTIN_TEMPLATES,
  TEMPLATE_CATEGORY_LABELS,
} from '@/core/engine/templateLibrary';
import {
  exportBatchProjectsZip,
  exportCarouselZip,
  exportMockupElement,
  exportProjectJsonBundle,
  exportSemanticHtmlSnippet,
  type ExportOutput,
} from '@/core/export/exportEngine';
import {
  detectVideoCapabilities,
  exportAnimatedChatVideo,
} from '@/core/export/videoExporter';
import { getActiveConversation, useStudioStore } from '@/core/store/useStudioStore';
import type { TemplateCategory } from '@/core/types';

export function ExportModal({
  open,
  onOpenChange,
  exportRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exportRef: React.RefObject<HTMLDivElement | null>;
}) {
  const project = useStudioStore((s) => s.project);
  const savedProjects = useStudioStore((s) => s.savedProjects);
  const setExportFormat = useStudioStore((s) => s.setExportFormat);
  const setExportScale = useStudioStore((s) => s.setExportScale);
  const setExportQuality = useStudioStore((s) => s.setExportQuality);
  const setExportAspectRatio = useStudioStore((s) => s.setExportAspectRatio);
  const setBackgroundMode = useStudioStore((s) => s.setBackgroundMode);
  const setCustomDimensions = useStudioStore((s) => s.setCustomDimensions);
  const setSafetyBadge = useStudioStore((s) => s.setSafetyBadge);
  const updateVideoOptions = useStudioStore((s) => s.updateVideoOptions);
  const setTimelineDelayMs = useStudioStore((s) => s.setTimelineDelayMs);
  const ensureCarouselSlides = useStudioStore((s) => s.ensureCarouselSlides);
  const addCarouselSlide = useStudioStore((s) => s.addCarouselSlide);
  const duplicateCarouselSlide = useStudioStore((s) => s.duplicateCarouselSlide);
  const deleteCarouselSlide = useStudioStore((s) => s.deleteCarouselSlide);
  const moveCarouselSlide = useStudioStore((s) => s.moveCarouselSlide);
  const updateCarouselSlide = useStudioStore((s) => s.updateCarouselSlide);

  const [exportTab, setExportTab] = useState<'image' | 'video' | 'carousel' | 'batch'>('image');
  const [isExporting, setIsExporting] = useState(false);
  const [videoProgressPct, setVideoProgressPct] = useState(0);
  const [videoProgressStage, setVideoProgressStage] = useState('');
  const [batchFailedItems, setBatchFailedItems] = useState<string[]>([]);
  const [batchIncludeDark, setBatchIncludeDark] = useState(true);
  const [batchIncludeLight, setBatchIncludeLight] = useState(true);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [exportSuccess, setExportSuccess] = useState<ExportOutput | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const videoAbortRef = useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  const caps = useMemo(() => detectVideoCapabilities(), []);
  const qualityPct = Math.round((project.exportSettings.quality ?? 0.92) * 100);
  const activeDevice =
    project.theme.deviceType ??
    (project.theme.osVariant === 'android' ? 'android' : 'iphone');
  const carouselSlides = project.carouselSlides ?? [];
  const activeConversation = getActiveConversation(project);
  const totalConvMessages = Math.max(1, activeConversation.messages.length);

  React.useEffect(() => {
    if (!open) {
      const state = useStudioStore.getState();
      if (state.ui.previewBackdropCss || state.renderedProject !== state.project) {
        useStudioStore.setState({
          renderedProject: state.project,
          ui: { ...state.ui, previewBackdropCss: null },
        });
      }
    }
  }, [open]);

  const applySlidePreviewToCanvas = (slide: {
    messageStartIndex: number;
    messageEndIndex: number;
    backgroundCss?: string;
  }) => {
    const state = useStudioStore.getState();
    const conv = getActiveConversation(state.project);
    const startIdx = Math.max(0, Math.min(conv.messages.length - 1, slide.messageStartIndex));
    const endIdx = Math.max(startIdx + 1, Math.min(conv.messages.length, slide.messageEndIndex));
    const slicedConv = {
      ...conv,
      messages: conv.messages.slice(startIdx, endIdx),
    };
    useStudioStore.setState({
      renderedProject: {
        ...state.project,
        conversations: state.project.conversations.map((c) =>
          c.id === conv.id ? slicedConv : c
        ),
      },
      ui: {
        ...state.ui,
        selectedElement: null,
        selectedMessageId: null,
        previewBackdropCss: slide.backgroundCss ?? null,
      },
    });
  };

  const waitRenderSettle = async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    await new Promise((r) => setTimeout(r, 40));
  };

  const handleRunExport = async () => {
    setExportError(null);
    setExportSuccess(null);
    setVideoPreviewUrl(null);
    setBatchFailedItems([]);
    setVideoProgressPct(0);
    setVideoProgressStage('');
    setIsExporting(true);
    try {
      if (exportTab === 'video') {
        const controller = new AbortController();
        videoAbortRef.current = controller;
        const vidRes = await exportAnimatedChatVideo(
          project,
          (pct, stage) => {
            setVideoProgressPct(pct);
            if (stage) setVideoProgressStage(stage);
          },
          { signal: controller.signal }
        );
        if (vidRes.previewUrl && vidRes.method !== 'animated_html_fallback') {
          setVideoPreviewUrl(vidRes.previewUrl);
        }
        setExportSuccess({
          filename: vidRes.filename,
          mimeType: vidRes.mimeType,
          widthPx: vidRes.widthPx,
          heightPx: vidRes.heightPx,
        });
      } else if (exportTab === 'carousel') {
        if (!exportRef.current) throw new Error('Preview surface is not ready yet.');
        const prevState = useStudioStore.getState();
        const prevRendered = prevState.renderedProject;
        const prevUi = prevState.ui;
        try {
          const res = await exportCarouselZip(
            exportRef.current,
            project.exportSettings,
            project,
            carouselSlides,
            (done, total, failed) => {
              setVideoProgressPct(Math.round((done / total) * 100));
              setVideoProgressStage(`Rendering slide ${done} of ${total} into ZIP...`);
              setBatchFailedItems([...failed]);
            },
            {
              prepareSlide: async (slide) => {
                applySlidePreviewToCanvas(slide);
                await waitRenderSettle();
              },
            }
          );
          setBatchFailedItems(res.failedItems ?? []);
          setExportSuccess(res);
        } finally {
          const current = useStudioStore.getState();
          useStudioStore.setState({
            renderedProject: prevRendered,
            ui: {
              ...current.ui,
              selectedElement: prevUi.selectedElement,
              selectedMessageId: prevUi.selectedMessageId,
              previewBackdropCss: null,
            },
          });
        }
      } else if (exportTab === 'batch') {
        if (!exportRef.current) throw new Error('Preview surface is not ready yet.');
        const sourceProjects =
          selectedBatchIds.length > 0
            ? savedProjects.filter((p) => selectedBatchIds.includes(p.id))
            : [project];
        const items: Array<{
          id: string;
          title: string;
          colorScheme: 'light' | 'dark' | 'dim';
          scaleFactor?: 1 | 2 | 3;
          projectSnapshot: typeof project;
        }> = [];
        for (const p of sourceProjects.length ? sourceProjects : [project]) {
          if (batchIncludeLight) {
            items.push({
              id: `${p.id}-light`,
              title: p.title,
              colorScheme: 'light',
              scaleFactor: project.exportSettings.scaleFactor,
              projectSnapshot: p,
            });
          }
          if (batchIncludeDark) {
            items.push({
              id: `${p.id}-dark`,
              title: p.title,
              colorScheme: 'dark',
              scaleFactor: project.exportSettings.scaleFactor,
              projectSnapshot: p,
            });
          }
          if (!batchIncludeLight && !batchIncludeDark) {
            items.push({
              id: p.id,
              title: p.title,
              colorScheme: p.theme.colorScheme,
              scaleFactor: project.exportSettings.scaleFactor,
              projectSnapshot: p,
            });
          }
        }
        const prevState = useStudioStore.getState();
        const prevRendered = prevState.renderedProject;
        const prevUi = prevState.ui;
        try {
          const { output, failedItems } = await exportBatchProjectsZip(
            exportRef.current,
            project.exportSettings,
            items,
            (done, total, failed) => {
              setVideoProgressPct(Math.round((done / total) * 100));
              setVideoProgressStage(`Rendered ${done} of ${total} screenshots...`);
              setBatchFailedItems([...failed]);
            },
            {
              prepareItem: async (item) => {
                const base = item.projectSnapshot ?? project;
                const state = useStudioStore.getState();
                useStudioStore.setState({
                  renderedProject: {
                    ...base,
                    theme: {
                      ...base.theme,
                      colorScheme: item.colorScheme,
                    },
                  },
                  ui: {
                    ...state.ui,
                    selectedElement: null,
                    selectedMessageId: null,
                    previewBackdropCss: null,
                  },
                });
                await waitRenderSettle();
              },
            }
          );
          setBatchFailedItems(failedItems);
          setExportSuccess(output);
        } finally {
          const current = useStudioStore.getState();
          useStudioStore.setState({
            renderedProject: prevRendered,
            ui: {
              ...current.ui,
              selectedElement: prevUi.selectedElement,
              selectedMessageId: prevUi.selectedMessageId,
              previewBackdropCss: null,
            },
          });
        }
      } else if (project.exportSettings.format === 'html_css') {
        const res = exportSemanticHtmlSnippet(project);
        setExportSuccess(res);
      } else {
        if (!exportRef.current) {
          throw new Error('Preview surface is not ready yet.');
        }
        // Ensure latest state is rendered and clear selection rings before snapshot
        const studioState = useStudioStore.getState();
        if (!studioState.ui.livePreviewEnabled) {
          studioState.forceUpdatePreview();
          await new Promise((r) => setTimeout(r, 60));
        }
        if (studioState.ui.selectedElement || studioState.ui.selectedMessageId) {
          studioState.setSelectedElement(null);
          studioState.setSelectedMessageId(null);
          await new Promise((r) => setTimeout(r, 40));
        }
        const res = await exportMockupElement(
          exportRef.current,
          project.exportSettings,
          project.title,
          project.theme.colorScheme
        );
        setExportSuccess(res);
      }
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Export failed. Please try again.'
      );
    } finally {
      videoAbortRef.current = null;
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="download-menu-dialog"
        className="max-h-[90vh] max-w-lg overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>Download Mockup (100% Free &amp; Zero Watermark)</DialogTitle>
          <DialogDescription>
            Every image, animated video, carousel ZIP, and batch PNG export is free with zero watermarks.
          </DialogDescription>
        </DialogHeader>

        {/* Image vs Video vs Carousel vs Batch Tabs */}
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setExportTab('image')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${exportTab === 'image'
              ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-800 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
              }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Image
          </button>
          <button
            type="button"
            data-testid="download-tab-video"
            onClick={() => setExportTab('video')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${exportTab === 'video'
              ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-800 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
              }`}
          >
            <Film className="h-3.5 w-3.5" />
            Video
          </button>
          <button
            type="button"
            data-testid="download-tab-carousel"
            onClick={() => {
              ensureCarouselSlides();
              setExportTab('carousel');
            }}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${exportTab === 'carousel'
              ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-800 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
              }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Carousel
          </button>
          <button
            type="button"
            data-testid="download-tab-batch"
            onClick={() => setExportTab('batch')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${exportTab === 'batch'
              ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-800 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
              }`}
          >
            <Download className="h-3.5 w-3.5" />
            Batch ZIP
          </button>
        </div>

        {/* Preview Before Export Summary */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-900/70">
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">
              {project.title}
            </p>
            <p className="text-slate-500">
              {activeDevice === 'iphone' ? 'iPhone (iOS 26)' : 'Android (Material 3)'} •{' '}
              {project.theme.colorScheme === 'dark' ? 'Dark Mode' : 'Light Mode'}
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            Preview Ready
          </span>
        </div>

        {exportTab === 'image' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2">
              {(['png', 'jpeg', 'webp', 'html_css'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setExportFormat(fmt)}
                  className={`rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${project.exportSettings.format === fmt
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800'
                    }`}
                >
                  {fmt === 'html_css' ? 'HTML' : fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}
                </button>
              ))}
            </div>

            {project.exportSettings.format !== 'html_css' && (
              <>
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Resolution Scale
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as const).map((scale) => (
                      <button
                        key={scale}
                        type="button"
                        onClick={() => setExportScale(scale)}
                        className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${project.exportSettings.scaleFactor === scale
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-800'
                          }`}
                      >
                        {scale}x {scale === 2 ? '(Retina)' : scale === 3 ? '(Ultra 3x)' : ''}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      Aspect Ratio
                    </span>
                    <select
                      aria-label="Export aspect ratio"
                      value={project.exportSettings.aspectRatioPreset ?? 'device'}
                      onChange={(e) =>
                        setExportAspectRatio(
                          e.target.value as 'device' | '9:16' | '4:5' | '1:1'
                        )
                      }
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="device">Device Screen Ratio</option>
                      <option value="9:16">9:16 Story / Reel</option>
                      <option value="4:5">4:5 Social Post</option>
                      <option value="1:1">1:1 Square</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      Background
                    </span>
                    <select
                      aria-label="Export background"
                      value={project.exportSettings.backgroundMode}
                      onChange={(e) =>
                        setBackgroundMode(
                          e.target.value as 'platform' | 'transparent' | 'solid'
                        )
                      }
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="platform">Match App Theme</option>
                      <option
                        value="transparent"
                        disabled={project.exportSettings.format === 'jpeg'}
                      >
                        Transparent BG
                      </option>
                      <option value="solid">Studio Solid Canvas</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Export Quality</span>
                    <span className="font-semibold">{qualityPct}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Export quality"
                    min={60}
                    max={100}
                    value={qualityPct}
                    onChange={(e) => setExportQuality(Number(e.target.value) / 100)}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={project.exportSettings.useCustomDimensions ?? false}
                        onChange={(e) =>
                          setCustomDimensions(
                            e.target.checked,
                            project.exportSettings.customWidthPx,
                            project.exportSettings.customHeightPx
                          )
                        }
                      />
                      Custom Output Dimensions (px)
                    </label>
                    <label className="flex items-center gap-1.5 font-medium">
                      <input
                        type="checkbox"
                        checked={project.theme.safetyBadge.enabled}
                        onChange={(e) => setSafetyBadge(e.target.checked)}
                      />
                      Mockup Disclosure
                    </label>
                  </div>

                  {project.exportSettings.useCustomDimensions && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Input
                        type="number"
                        aria-label="Custom width px"
                        value={project.exportSettings.customWidthPx ?? 1080}
                        onChange={(e) =>
                          setCustomDimensions(
                            true,
                            Math.max(200, Number(e.target.value) || 1080),
                            project.exportSettings.customHeightPx
                          )
                        }
                        className="h-8 text-xs"
                      />
                      <Input
                        type="number"
                        aria-label="Custom height px"
                        value={project.exportSettings.customHeightPx ?? 1350}
                        onChange={(e) =>
                          setCustomDimensions(
                            true,
                            project.exportSettings.customWidthPx,
                            Math.max(200, Number(e.target.value) || 1350)
                          )
                        }
                        className="h-8 text-xs"
                      />
                    </div>
                  )}
                </div>

                {/* Free Multi-Slide Carousel & Batch ZIP Shortcuts */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="free-carousel-export-btn"
                    onClick={() => {
                      ensureCarouselSlides();
                      setExportTab('carousel');
                    }}
                    className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100/70 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5" />
                      Carousel ZIP
                    </span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Free</span>
                  </button>
                  <button
                    type="button"
                    data-testid="free-batch-export-btn"
                    onClick={() => setExportTab('batch')}
                    className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100/70 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Download className="h-3.5 w-3.5" />
                      Batch PNG ZIP
                    </span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Free</span>
                  </button>
                </div>
              </>
            )}
          </div>
        ) : exportTab === 'video' ? (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/40">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-indigo-950 dark:text-indigo-200">
                  Animated Story Video ({caps.extension.toUpperCase()})
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  Free Forever
                </span>
              </div>
              <p className="mt-1 text-[11px] text-indigo-900/80 dark:text-indigo-200/80">
                Includes typing bubbles, voice waveform playback, read receipts, transitions, and smooth auto-scroll.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  Video Aspect Ratio
                </span>
                <select
                  aria-label="Video aspect ratio"
                  value={project.timeline.videoOptions?.aspectRatio ?? '9:16'}
                  onChange={(e) =>
                    updateVideoOptions({
                      aspectRatio: e.target.value as '9:16' | '16:9' | '4:5' | '1:1',
                    })
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="9:16">9:16 Reels / Shorts</option>
                  <option value="16:9">16:9 Widescreen</option>
                  <option value="4:5">4:5 Social Feed</option>
                  <option value="1:1">1:1 Square</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  Animation Pacing
                </span>
                <select
                  aria-label="Animation pacing"
                  value={project.timeline.defaultMessageDelayMs}
                  onChange={(e) => setTimelineDelayMs(Number(e.target.value))}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value={500}>Fast (0.5s / msg)</option>
                  <option value={900}>Natural (0.9s / msg)</option>
                  <option value={1500}>Slow (1.5s / msg)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  Resolution
                </span>
                <select
                  aria-label="Video resolution"
                  value={project.timeline.videoOptions?.resolution ?? '1080p'}
                  onChange={(e) =>
                    updateVideoOptions({
                      resolution: e.target.value as '720p' | '1080p' | '1440p' | '4k',
                    })
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p FHD</option>
                  <option value="1440p" disabled={!caps.supports1440p}>
                    1440p {!caps.supports1440p ? '(N/A)' : ''}
                  </option>
                  <option value="4k" disabled={!caps.supports4K}>
                    4K UHD {!caps.supports4K ? '(Unsupported)' : ''}
                  </option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  Frame Rate
                </span>
                <select
                  aria-label="Video frame rate"
                  value={project.timeline.videoOptions?.fps ?? 30}
                  onChange={(e) =>
                    updateVideoOptions({
                      fps: Number(e.target.value) as 24 | 30 | 60,
                    })
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value={24}>24 FPS</option>
                  <option value={30}>30 FPS</option>
                  <option value={60} disabled={!caps.supports60Fps}>
                    60 FPS {!caps.supports60Fps ? '(Unsupported)' : ''}
                  </option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  Transition
                </span>
                <select
                  aria-label="Video transition"
                  value={project.timeline.videoOptions?.transitionEffect ?? 'fade'}
                  onChange={(e) =>
                    updateVideoOptions({
                      transitionEffect: e.target.value as 'none' | 'fade' | 'slide',
                    })
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="fade">Fade</option>
                  <option value="slide">Slide</option>
                  <option value="none">Instant</option>
                </select>
              </label>
            </div>

            {isExporting && (
              <div
                data-testid="video-export-progress"
                role="progressbar"
                aria-valuenow={videoProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="space-y-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/50"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-950 dark:text-indigo-200">
                  <span>{videoProgressStage || 'Rendering animated video...'}</span>
                  <span>{videoProgressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-200/80 dark:bg-indigo-900">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-150"
                    style={{ width: `${Math.max(4, videoProgressPct)}%` }}
                  />
                </div>
              </div>
            )}

            {caps.reasonIfLimited && (
              <p className="rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                {caps.reasonIfLimited}
              </p>
            )}
          </div>
        ) : exportTab === 'carousel' ? (
          <div className="space-y-3 text-xs" data-testid="carousel-export-panel">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-slate-900 dark:text-white">
                  Multi-Slide Carousel ({carouselSlides.length} slides)
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Consistent dimensions &amp; styles across every slide. Unlimited slides, free ZIP export.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="add-carousel-slide-btn"
                onClick={() => addCarouselSlide()}
              >
                <Plus className="h-3.5 w-3.5" /> Add Slide
              </Button>
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto pr-0.5">
              {carouselSlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  data-testid={`carousel-slide-${slide.id}`}
                  className="space-y-2 rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400">#{idx + 1}</span>
                    <Input
                      value={slide.title}
                      aria-label={`Slide ${idx + 1} title`}
                      onChange={(e) => updateCarouselSlide(slide.id, { title: e.target.value })}
                      className="h-7 flex-1 text-xs"
                    />
                    <button
                      type="button"
                      data-testid={`preview-slide-${idx}`}
                      aria-label={`Preview slide ${idx + 1}`}
                      onClick={() => applySlidePreviewToCanvas(slide)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50 cursor-pointer"
                    >
                      <Eye className="h-3 w-3" /> Preview
                    </button>
                    <button
                      type="button"
                      aria-label={`Move slide ${idx + 1} up`}
                      disabled={idx === 0}
                      onClick={() => moveCarouselSlide(slide.id, 'up')}
                      className="rounded p-1 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move slide ${idx + 1} down`}
                      disabled={idx === carouselSlides.length - 1}
                      onClick={() => moveCarouselSlide(slide.id, 'down')}
                      className="rounded p-1 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Duplicate slide ${idx + 1}`}
                      onClick={() => duplicateCarouselSlide(slide.id)}
                      className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete slide ${idx + 1}`}
                      onClick={() => deleteCarouselSlide(slide.id)}
                      className="rounded p-1 text-rose-500 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Individual Slide Controls: Message Slice & Consistent Visual Backdrop */}
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <label className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                      <span>From:</span>
                      <input
                        type="number"
                        aria-label={`Slide ${idx + 1} start message`}
                        min={1}
                        max={totalConvMessages}
                        value={Math.min(totalConvMessages, slide.messageStartIndex + 1)}
                        onChange={(e) => {
                          const start1 = Math.max(1, Math.min(totalConvMessages, Number(e.target.value) || 1));
                          const start0 = start1 - 1;
                          updateCarouselSlide(slide.id, {
                            messageStartIndex: start0,
                            messageEndIndex: Math.max(start0 + 1, slide.messageEndIndex),
                          });
                        }}
                        className="h-6 w-12 rounded border border-slate-200 bg-white px-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                      <span>To:</span>
                      <input
                        type="number"
                        aria-label={`Slide ${idx + 1} end message`}
                        min={1}
                        max={totalConvMessages}
                        value={Math.min(totalConvMessages, Math.max(slide.messageStartIndex + 1, slide.messageEndIndex))}
                        onChange={(e) => {
                          const endVal = Math.max(
                            slide.messageStartIndex + 1,
                            Math.min(totalConvMessages, Number(e.target.value) || totalConvMessages)
                          );
                          updateCarouselSlide(slide.id, { messageEndIndex: endVal });
                        }}
                        className="h-6 w-12 rounded border border-slate-200 bg-white px-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </label>
                    <select
                      aria-label={`Slide ${idx + 1} backdrop`}
                      value={slide.backgroundCss ?? ''}
                      onChange={(e) =>
                        updateCarouselSlide(slide.id, {
                          backgroundCss: e.target.value || undefined,
                        })
                      }
                      className="h-6 rounded border border-slate-200 bg-white px-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="">Theme Backdrop</option>
                      <option value="linear-gradient(135deg, #0f172a 0%, #312e81 55%, #1e1b4b 100%)">
                        Midnight
                      </option>
                      <option value="linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)">
                        Sunset
                      </option>
                      <option value="linear-gradient(135deg, #064e3b 0%, #10b981 100%)">
                        Emerald
                      </option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
            {isExporting && (
              <div
                data-testid="carousel-export-progress"
                role="progressbar"
                aria-valuenow={videoProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="space-y-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/50"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-950 dark:text-indigo-200">
                  <span>{videoProgressStage || 'Rendering carousel slides...'}</span>
                  <span>{videoProgressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-200/80 dark:bg-indigo-900">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-150"
                    style={{ width: `${Math.max(4, videoProgressPct)}%` }}
                  />
                </div>
              </div>
            )}
            {batchFailedItems.length > 0 && (
              <div
                data-testid="failed-export-items"
                role="alert"
                className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
              >
                Failed slides: {batchFailedItems.join(', ')}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 text-xs" data-testid="batch-export-panel">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-900 dark:text-white">
                Batch PNG ZIP Export (Free, Unlimited)
              </p>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                No export caps
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={batchIncludeLight}
                  onChange={(e) => setBatchIncludeLight(e.target.checked)}
                />
                Include Light Variation
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={batchIncludeDark}
                  onChange={(e) => setBatchIncludeDark(e.target.checked)}
                />
                Include Dark Variation
              </label>
            </div>
            {savedProjects.length > 0 && (
              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase text-slate-400">
                    Saved Projects ({selectedBatchIds.length || 1} selected of {savedProjects.length})
                  </p>
                  <div className="flex items-center gap-2 text-[10px]">
                    <button
                      type="button"
                      data-testid="batch-select-all-btn"
                      onClick={() => setSelectedBatchIds(savedProjects.map((p) => p.id))}
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      data-testid="batch-clear-btn"
                      onClick={() => setSelectedBatchIds([])}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                {savedProjects.map((sp) => (
                  <label key={sp.id} className="flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={selectedBatchIds.includes(sp.id)}
                      onChange={(e) =>
                        setSelectedBatchIds((prev) =>
                          e.target.checked ? [...prev, sp.id] : prev.filter((id) => id !== sp.id)
                        )
                      }
                    />
                    <span className="truncate">{sp.title}</span>
                  </label>
                ))}
              </div>
            )}
            {isExporting && (
              <div
                data-testid="batch-export-progress"
                role="progressbar"
                aria-valuenow={videoProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="space-y-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/50"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-950 dark:text-indigo-200">
                  <span>{videoProgressStage || 'Rendering batch PNGs...'}</span>
                  <span>{videoProgressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-200/80 dark:bg-indigo-900">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-150"
                    style={{ width: `${Math.max(4, videoProgressPct)}%` }}
                  />
                </div>
              </div>
            )}
            {batchFailedItems.length > 0 && (
              <div
                data-testid="failed-export-items"
                role="alert"
                className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
              >
                Failed items: {batchFailedItems.join(', ')}
              </div>
            )}
          </div>
        )}

        {exportError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {exportError}
          </div>
        )}

        {exportSuccess && (
          <div
            data-testid="export-success-state"
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Exported {exportSuccess.filename}</p>
              <p className="opacity-80">
                {exportSuccess.mimeType === 'application/zip'
                  ? `Standard multi-file ZIP archive downloaded${
                      exportSuccess.widthPx >= 100
                        ? ` (${exportSuccess.widthPx} × ${exportSuccess.heightPx}px per slide)`
                        : ` (${exportSuccess.widthPx} of ${exportSuccess.heightPx} rendered)`
                    }${
                      exportSuccess.failedItems?.length
                        ? ` • ${exportSuccess.failedItems.length} failed`
                        : ' • Watermark-free'
                    }`
                  : exportSuccess.widthPx > 0
                    ? `${exportSuccess.widthPx} × ${exportSuccess.heightPx}px • Watermark-free`
                    : 'Semantic HTML transcript downloaded'}
              </p>
              {videoPreviewUrl && (
                <video
                  data-testid="modal-video-player"
                  controls
                  playsInline
                  muted
                  src={videoPreviewUrl}
                  className="mt-2 max-h-48 w-full rounded-md bg-slate-950 object-contain"
                />
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {isExporting && exportTab === 'video' && (
            <Button
              type="button"
              variant="outline"
              data-testid="cancel-video-export-btn"
              onClick={() => videoAbortRef.current?.abort()}
            >
              <X className="h-4 w-4" /> Cancel
            </Button>
          )}
          <Button
            type="button"
            variant="gradient"
            onClick={handleRunExport}
            disabled={isExporting}
            data-testid="confirm-export-btn"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Rendering...
              </>
            ) : exportTab === 'video' ? (
              <>
                <Film className="h-4 w-4" /> Export Video
              </>
            ) : exportTab === 'carousel' ? (
              <>
                <Layers className="h-4 w-4" /> Download Carousel ZIP
              </>
            ) : exportTab === 'batch' ? (
              <>
                <Download className="h-4 w-4" /> Download Batch ZIP
              </>
            ) : project.exportSettings.format === 'html_css' ? (
              <>
                <FileCode2 className="h-4 w-4" /> Download HTML
              </>
            ) : (
              <>
                <Download className="h-4 w-4" /> Download{' '}
                {project.exportSettings.format === 'jpeg'
                  ? 'JPG'
                  : project.exportSettings.format.toUpperCase()}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ScriptImportModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const importScreenplay = useStudioStore((s) => s.importScreenplay);
  const [scriptText, setScriptText] = useState(
    'You: Wait, did you export the mockup already?\nMaya: Just finished! Check the link preview.\nMaya [voice 0:14]: Quick feedback note\n[system]: Daniel joined the conversation'
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleImport = () => {
    const res = importScreenplay(scriptText);
    if (res.importedCount === 0) {
      setFeedback(res.warnings[0] ?? 'No valid dialogue lines detected.');
      return;
    }
    setFeedback(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Bulk Paste Screenplay Script</DialogTitle>
          <DialogDescription>
            Format each line as &ldquo;Name: Message&rdquo;, &ldquo;Name [voice 0:14]: note&rdquo;, or &ldquo;[system]: Notice&rdquo;.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={scriptText}
          onChange={(e) => setScriptText(e.target.value)}
          className="min-h-[160px] font-mono text-xs"
        />
        {feedback && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {feedback}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" variant="gradient" onClick={handleImport}>
            <Sparkles className="h-4 w-4" /> Build Conversation
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function TemplatePickerModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const customTemplates = useStudioStore((s) => s.customTemplates);
  const applyTemplate = useStudioStore((s) => s.applyTemplate);
  const saveCurrentAsTemplate = useStudioStore((s) => s.saveCurrentAsTemplate);
  const duplicateTemplate = useStudioStore((s) => s.duplicateTemplate);
  const updateCustomTemplate = useStudioStore((s) => s.updateCustomTemplate);
  const deleteCustomTemplate = useStudioStore((s) => s.deleteCustomTemplate);
  const resetToSeed = useStudioStore((s) => s.resetToSeed);

  const [categoryFilter, setCategoryFilter] = useState<'all' | TemplateCategory>('all');
  const [newTplTitle, setNewTplTitle] = useState('');
  const [newTplCategory, setNewTplCategory] = useState<TemplateCategory>('marketing');

  const allTemplates = [...customTemplates, ...BUILTIN_TEMPLATES];
  const visible = allTemplates.filter(
    (t) => categoryFilter === 'all' || t.category === categoryFilter
  );

  const handleSaveCurrent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTplTitle.trim()) return;
    await saveCurrentAsTemplate(
      newTplTitle,
      newTplCategory,
      'Custom template saved from active conversation'
    );
    setNewTplTitle('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Template Library (9 Categories + Custom)</DialogTitle>
          <DialogDescription>
            Load fictional conversation templates, duplicate them, or save your current conversation as a reusable template.
          </DialogDescription>
        </DialogHeader>

        {/* Save current conversation as template */}
        <form
          onSubmit={(e) => void handleSaveCurrent(e)}
          className="flex flex-col gap-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 sm:flex-row dark:border-indigo-900 dark:bg-indigo-950/20"
        >
          <Input
            placeholder="Save current chat as template..."
            value={newTplTitle}
            onChange={(e) => setNewTplTitle(e.target.value)}
            className="h-8 flex-1 bg-white text-xs dark:bg-slate-950"
          />
          <select
            aria-label="New template category"
            value={newTplCategory}
            onChange={(e) => setNewTplCategory(e.target.value as TemplateCategory)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            {Object.entries(TEMPLATE_CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" variant="gradient">
            <Plus className="h-3.5 w-3.5" /> Save Template
          </Button>
        </form>

        {/* Category Filter */}
        <div className="flex items-center justify-between gap-2">
          <select
            aria-label="Filter templates by category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | TemplateCategory)
            }
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All 9 Categories ({allTemplates.length})</option>
            {Object.entries(TEMPLATE_CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {visible.map((tpl) => (
            <div
              key={tpl.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {TEMPLATE_CATEGORY_LABELS[tpl.category]}
                  </span>
                  {tpl.isCustom && (
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                      Custom
                    </span>
                  )}
                </div>

                {tpl.isCustom ? (
                  <Input
                    value={tpl.title}
                    onChange={(e) =>
                      void updateCustomTemplate({ ...tpl, title: e.target.value })
                    }
                    className="mt-1.5 h-7 text-xs font-semibold"
                  />
                ) : (
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {tpl.title}
                  </p>
                )}

                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {tpl.description}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    applyTemplate(tpl);
                    onOpenChange(false);
                  }}
                >
                  Apply
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  title="Duplicate template"
                  aria-label={`Duplicate ${tpl.title}`}
                  onClick={() => void duplicateTemplate(tpl)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                {tpl.isCustom && (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Delete ${tpl.title}`}
                    onClick={() => void deleteCustomTemplate(tpl.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              resetToSeed();
              onOpenChange(false);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset to Default Template
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ProjectsModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const project = useStudioStore((s) => s.project);
  const savedProjects = useStudioStore((s) => s.savedProjects);
  const duplicateCurrentProject = useStudioStore((s) => s.duplicateCurrentProject);
  const renameSavedProject = useStudioStore((s) => s.renameSavedProject);
  const restoreProjectById = useStudioStore((s) => s.restoreProjectById);
  const deleteSavedProject = useStudioStore((s) => s.deleteSavedProject);
  const setActiveTab = useStudioStore((s) => s.setActiveTab);
  const cloudUser = useStudioStore((s) => s.cloudUser);
  const cloudAuthLoading = useStudioStore((s) => s.cloudAuthLoading);
  const cloudAuthError = useStudioStore((s) => s.cloudAuthError);
  const refreshCloudSession = useStudioStore((s) => s.refreshCloudSession);
  const registerCloudAccount = useStudioStore((s) => s.registerCloudAccount);
  const loginCloudAccount = useStudioStore((s) => s.loginCloudAccount);
  const logoutCloudAccount = useStudioStore((s) => s.logoutCloudAccount);
  const cloudSyncToken = useStudioStore((s) => s.cloudSyncToken);
  const cloudSyncStatus = useStudioStore((s) => s.cloudSyncStatus);
  const cloudSyncMessage = useStudioStore((s) => s.cloudSyncMessage);
  const setCloudSyncToken = useStudioStore((s) => s.setCloudSyncToken);
  const pushToCloud = useStudioStore((s) => s.pushToCloud);
  const pullFromCloud = useStudioStore((s) => s.pullFromCloud);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showCloudPanel, setShowCloudPanel] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authDisplayName, setAuthDisplayName] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showTokenFallback, setShowTokenFallback] = useState(false);

  React.useEffect(() => {
    if (open) {
      void refreshCloudSession();
    }
  }, [open, refreshCloudSession]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Saved Chats &amp; Project Library</DialogTitle>
          <DialogDescription>
            Restore, duplicate, rename, or export your IndexedDB saved projects.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              Active: {project.title}
            </p>
            <p className="text-[11px] text-slate-500">
              {project.platformId} • {project.theme.deviceType === 'android' ? 'Android' : 'iPhone'} (
              {project.theme.colorScheme})
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => exportProjectJsonBundle(project)}
            >
              Export .JSON
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void duplicateCurrentProject()}
            >
              <Copy className="h-3.5 w-3.5" /> Duplicate Project
            </Button>
          </div>
        </div>

        {/* Free Cloud Sync & Reusable Characters */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="free-cloud-sync-btn"
            onClick={() => setShowCloudPanel((v) => !v)}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Cloud className="h-3.5 w-3.5 text-indigo-500" />
              Cloud Sync Library
            </span>
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
              FREE
            </span>
          </button>
          <button
            type="button"
            data-testid="free-character-lib-btn"
            onClick={() => {
              setActiveTab('characters');
              onOpenChange(false);
            }}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-indigo-500" />
              Character Library
            </span>
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
              FREE
            </span>
          </button>
        </div>

        {showCloudPanel && (
          <div
            data-testid="cloud-sync-panel"
            className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 text-xs dark:border-indigo-900 dark:bg-indigo-950/30"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-slate-900 dark:text-white">
                Cloud Account &amp; Private Sync (Free)
              </p>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                UNLIMITED &amp; FREE
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              All projects &amp; characters save automatically in local IndexedDB. Optionally create a free account to sync privately across devices.
            </p>

            {cloudUser ? (
              <div
                data-testid="cloud-authenticated-card"
                className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 dark:border-emerald-900 dark:bg-emerald-950/40"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-emerald-900 dark:text-emerald-200">
                    Signed in as {cloudUser.displayName}
                  </p>
                  <p className="truncate text-[10px] text-emerald-700 dark:text-emerald-400">
                    {cloudUser.email} • Private isolated cloud vault active
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="auth-logout-btn"
                  disabled={cloudAuthLoading}
                  onClick={() => void logoutCloudAccount()}
                >
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-slate-900">
                    <button
                      type="button"
                      data-testid="auth-tab-register"
                      onClick={() => setAuthMode('register')}
                      className={`rounded px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                        authMode === 'register'
                          ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-800 dark:text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      Create Free Account
                    </button>
                    <button
                      type="button"
                      data-testid="auth-tab-login"
                      onClick={() => setAuthMode('login')}
                      className={`rounded px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                        authMode === 'login'
                          ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-800 dark:text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      Sign In
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="toggle-sync-key-btn"
                    onClick={() => setShowTokenFallback((v) => !v)}
                    className="text-[10px] text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                  >
                    {showTokenFallback ? 'Hide Sync Key' : 'Use Sync Key instead'}
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (authMode === 'register') {
                      const ok = await registerCloudAccount({
                        email: authEmail,
                        password: authPassword,
                        displayName: authDisplayName,
                      });
                      if (ok) setAuthPassword('');
                    } else {
                      const ok = await loginCloudAccount({
                        email: authEmail,
                        password: authPassword,
                      });
                      if (ok) setAuthPassword('');
                    }
                  }}
                  className="space-y-1.5"
                >
                  {authMode === 'register' && (
                    <Input
                      aria-label="Account display name"
                      placeholder="Creator name (e.g. Jordan)"
                      value={authDisplayName}
                      onChange={(e) => setAuthDisplayName(e.target.value)}
                      className="h-8 text-xs"
                    />
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="email"
                      required
                      aria-label="Account email"
                      placeholder="you@example.com"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Input
                      type="password"
                      required
                      minLength={8}
                      aria-label="Account password"
                      placeholder="Password (8+ chars)"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  {cloudAuthError && (
                    <p
                      role="alert"
                      data-testid="cloud-auth-error"
                      className="text-[11px] font-medium text-rose-600"
                    >
                      {cloudAuthError}
                    </p>
                  )}
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={cloudAuthLoading}
                    data-testid="auth-submit-btn"
                  >
                    {cloudAuthLoading
                      ? 'Authenticating...'
                      : authMode === 'register'
                        ? 'Create Free Account & Unlock Cloud Sync'
                        : 'Sign In to Cloud Vault'}
                  </Button>
                </form>

                {showTokenFallback && (
                  <div className="space-y-1.5 border-t border-slate-200 pt-2 dark:border-slate-800">
                    <p className="text-[10px] text-slate-500">
                      Alternative: workspace sync key (&ge; 24 chars), isolated per hashed key.
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="password"
                        aria-label="Private workspace sync token"
                        placeholder="Paste 24+ char sync key..."
                        value={cloudSyncToken}
                        onChange={(e) => setCloudSyncToken(e.target.value)}
                        className="h-8 flex-1 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const arr = new Uint8Array(18);
                          crypto.getRandomValues(arr);
                          const gen = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
                          setCloudSyncToken(gen);
                        }}
                      >
                        Generate Key
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant="gradient"
                data-testid="cloud-push-btn"
                disabled={cloudSyncStatus === 'syncing'}
                onClick={() => void pushToCloud()}
              >
                Upload &amp; Sync All
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="cloud-pull-btn"
                disabled={cloudSyncStatus === 'syncing'}
                onClick={() => void pullFromCloud()}
              >
                Restore from Cloud
              </Button>
            </div>
            {cloudSyncMessage && (
              <p
                role="status"
                data-testid="cloud-sync-status"
                className={`text-[11px] font-medium ${cloudSyncStatus === 'error' ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-300'
                  }`}
              >
                {cloudSyncMessage}
              </p>
            )}
          </div>
        )}

        <div className="max-h-64 space-y-2 overflow-y-auto">
          {savedProjects.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No saved projects in IndexedDB yet. Click Save Chat to persist your draft.
            </p>
          ) : (
            savedProjects.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800"
              >
                <div className="min-w-0 flex-1">
                  {renamingId === item.id ? (
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={renameDraft}
                        aria-label={`Rename ${item.title}`}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        className="h-7 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          void renameSavedProject(item.id, renameDraft);
                          setRenamingId(null);
                        }}
                      >
                        Save
                      </Button>
                    </div>
                  ) : (
                    <>
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.platformId} • {new Date(item.updatedAt).toLocaleTimeString()}
                      </p>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void restoreProjectById(item.id);
                      onOpenChange(false);
                    }}
                  >
                    <FolderOpen className="h-3 w-3" /> Open
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(item.id);
                      setRenameDraft(item.title);
                    }}
                    aria-label={`Rename ${item.title}`}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {item.id !== project.id &&
                    (confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            void deleteSavedProject(item.id);
                            setConfirmDeleteId(null);
                          }}
                        >
                          Confirm
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ))}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmClearModal({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clear all messages?</DialogTitle>
          <DialogDescription>
            This empties the active conversation thread. You can still press Undo (Cmd+Z) to restore them.
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            Clear Conversation
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
