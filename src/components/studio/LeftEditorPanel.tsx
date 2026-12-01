'use client';

import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Camera,
  Copy,
  ImagePlus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Wand2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { AiMagicWriteModal } from '@/components/studio/AiMagicWriteModal';
import { GENERATOR_MAP } from '@/core/registry/generators';
import { validateImageFileUpload } from '@/core/security/validation';
import { getActiveConversation, useStudioStore } from '@/core/store/useStudioStore';
import { STARTER_TEMPLATES } from '@/core/engine/seedData';
import { BUILTIN_TEMPLATES } from '@/core/engine/templateLibrary';
import { WhatsAppGroupEditor } from '@/components/studio/WhatsAppGroupEditor';
import { InstagramDmEditor } from '@/components/studio/InstagramDmEditor';
import { InstagramStoryEditor } from '@/components/studio/InstagramStoryEditor';
import { InstagramPostEditor } from '@/components/studio/InstagramPostEditor';
import { ImessageEditor } from '@/components/studio/ImessageEditor';
import { AndroidMessagesEditor } from '@/components/studio/AndroidMessagesEditor';
import { TelegramEditor } from '@/components/studio/TelegramEditor';
import { DiscordEditor } from '@/components/studio/DiscordEditor';
import { FakeCallEditor } from '@/components/studio/FakeCallEditor';
import type { MessageType, ReadReceiptStatus, VerificationBadgeType } from '@/core/types';
import { cn } from '@/lib/utils';

export function LeftEditorPanel({
  onOpenScriptImport,
  onRequestClearAll,
}: {
  onOpenScriptImport: () => void;
  onRequestClearAll: () => void;
}) {
  const project = useStudioStore((s) => s.project);
  const ui = useStudioStore((s) => s.ui);
  const addMessage = useStudioStore((s) => s.addMessage);
  const updateMessage = useStudioStore((s) => s.updateMessage);
  const duplicateMessage = useStudioStore((s) => s.duplicateMessage);
  const switchMessageSender = useStudioStore((s) => s.switchMessageSender);
  const deleteMessage = useStudioStore((s) => s.deleteMessage);
  const moveMessage = useStudioStore((s) => s.moveMessage);
  const toggleMessageReaction = useStudioStore((s) => s.toggleMessageReaction);
  const upsertParticipant = useStudioStore((s) => s.upsertParticipant);
  const deleteParticipant = useStudioStore((s) => s.deleteParticipant);
  const setSelfParticipant = useStudioStore((s) => s.setSelfParticipant);
  const updateGroupMeta = useStudioStore((s) => s.updateGroupMeta);
  const updatePostMeta = useStudioStore((s) => s.updatePostMeta);
  const updateStorySlide = useStudioStore((s) => s.updateStorySlide);
  const setActiveStorySlide = useStudioStore((s) => s.setActiveStorySlide);
  const updateCallMeta = useStudioStore((s) => s.updateCallMeta);
  const updateHeaderState = useStudioStore((s) => s.updateHeaderState);
  const setTypingPreview = useStudioStore((s) => s.setTypingPreview);
  const setTimelineOpen = useStudioStore((s) => s.setTimelineOpen);
  const setTimelineDelayMs = useStudioStore((s) => s.setTimelineDelayMs);
  const applyTemplate = useStudioStore((s) => s.applyTemplate);
  const setActiveTab = useStudioStore((s) => s.setActiveTab);
  const characters = useStudioStore((s) => s.characters);
  const saveCharacter = useStudioStore((s) => s.saveCharacter);
  const duplicateCharacter = useStudioStore((s) => s.duplicateCharacter);
  const deleteCharacter = useStudioStore((s) => s.deleteCharacter);
  const importCharacters = useStudioStore((s) => s.importCharacters);
  const applyCharacterToConversation = useStudioStore((s) => s.applyCharacterToConversation);

  const conv = getActiveConversation(project);
  const manifest = GENERATOR_MAP[project.platformId];

  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [newCharName, setNewCharName] = useState('');
  const [newCharHandle, setNewCharHandle] = useState('');
  const [newCharDesc, setNewCharDesc] = useState('');
  const [newCharColor, setNewCharColor] = useState('#4F46E5');
  const [newCharAvatarDataUrl, setNewCharAvatarDataUrl] = useState<string | undefined>(undefined);
  const [newCharRole, setNewCharRole] = useState<'contact' | 'self' | 'group_member'>('contact');

  const [composerText, setComposerText] = useState('');
  const [composerSenderId, setComposerSenderId] = useState(conv.selfParticipantId);
  const [composerType, setComposerType] = useState<MessageType>('text');
  const [composerTime, setComposerTime] = useState('9:42 AM');
  const [composerReceipt, setComposerReceipt] = useState<ReadReceiptStatus>('read');
  const [composerForwarded, setComposerForwarded] = useState<
    'none' | 'forwarded' | 'frequently_forwarded'
  >('none');
  const [composerReplyToId, setComposerReplyToId] = useState<string>('');
  const [composerCallOutcome, setComposerCallOutcome] = useState<
    'answered' | 'missed' | 'declined'
  >('missed');
  const [composerCallMedia, setComposerCallMedia] = useState<'voice' | 'video'>('voice');
  const [newMemberName, setNewMemberName] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [mediaVoiceSecs, setMediaVoiceSecs] = useState(14);
  const [mediaDocName, setMediaDocName] = useState('Q4-Launch-Brief.pdf');
  const [mediaLocationName, setMediaLocationName] = useState('Blue Bottle Coffee • 66 Mint St');
  const [mediaContactName, setMediaContactName] = useState('Alex Rivera');
  const [mediaLinkUrl, setMediaLinkUrl] = useState('https://chatforge.studio/demo');
  const [mediaLinkTitle, setMediaLinkTitle] = useState('ChatForge Studio Demo');

  const effectiveSenderId = project.cast.some((p) => p.id === composerSenderId)
    ? composerSenderId
    : conv.selfParticipantId;

  if (project.platformId === 'whatsapp-group-chat') {
    return (
      <WhatsAppGroupEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  if (project.platformId === 'instagram-dm') {
    return (
      <InstagramDmEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  if (project.platformId === 'instagram-story') {
    return (
      <InstagramStoryEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  if (project.platformId === 'instagram-post') {
    return (
      <InstagramPostEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  if (project.platformId === 'imessage') {
    return (
      <ImessageEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  if (project.platformId === 'android-messages') {
    return (
      <AndroidMessagesEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  if (project.platformId === 'telegram-chat') {
    return (
      <TelegramEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  if (project.platformId === 'discord-chat') {
    return (
      <DiscordEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  if (project.platformId === 'fake-call-screen') {
    return (
      <FakeCallEditor
        onOpenScriptImport={onOpenScriptImport}
        onRequestClearAll={onRequestClearAll}
      />
    );
  }

  const handleAddMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerText.trim() && composerType === 'text') return;
    const defaultTextByType: Partial<Record<MessageType, string>> = {
      unread_divider: '1 UNREAD MESSAGE',
      date_separator: 'Today',
      sticker: '🎉',
      audio: 'Studio-Voice-Mix.mp3',
      video_preview: 'Quick studio clip preview',
    };
    addMessage({
      senderId: effectiveSenderId,
      type: composerType,
      text:
        composerText.trim() ||
        defaultTextByType[composerType] ||
        `${composerType.replace('_', ' ')} attachment`,
      timestampLabel: composerTime.trim() || '9:42 AM',
      readStatus: composerReceipt,
      forwardedLabel: composerForwarded,
      replyToMessageId: composerReplyToId || undefined,
      callOutcome: composerCallOutcome,
      callMedia: composerCallMedia,
    });
    setComposerText('');
    setComposerReplyToId('');
    setComposerForwarded('none');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    try {
      const safeDataUrl = await validateImageFileUpload(file);
      addMessage({
        senderId: effectiveSenderId,
        type: 'image',
        text: composerText.trim(),
        timestampLabel: composerTime.trim() || '9:42 AM',
        imageDataUrl: safeDataUrl,
      });
      setComposerText('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Invalid image upload.');
    }
  };

  const handleParticipantAvatarUpload = async (
    participant: (typeof project.cast)[number],
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    try {
      const safeDataUrl = await validateImageFileUpload(file);
      upsertParticipant({ ...participant, avatarDataUrl: safeDataUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Invalid avatar upload.');
    }
  };

  const handleAddParticipant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    const colors = ['#4F46E5', '#059669', '#2563EB', '#DB2777', '#D97706'];
    upsertParticipant({
      id: `part_${Date.now()}`,
      displayName: newMemberName.trim(),
      handle: `@${newMemberName.trim().toLowerCase().replace(/\s+/g, '')}`,
      avatarFallbackColor: colors[project.cast.length % colors.length],
      nameColorHex: colors[project.cast.length % colors.length],
      verifiedBadge: 'none',
    });
    setNewMemberName('');
  };

  const activeTabValue =
    ui.activeTab === 'contact' ||
    ui.activeTab === 'participants' ||
    ui.activeTab === 'media' ||
    ui.activeTab === 'templates' ||
    ui.activeTab === 'characters' ||
    ui.activeTab === 'animation'
      ? ui.activeTab
      : 'messages';

  const primaryContact =
    project.cast.find((p) => p.id !== conv.selfParticipantId) ?? project.cast[0];

  return (
    <div className="flex h-full flex-col">
      <Tabs
        value={activeTabValue}
        onValueChange={(v) => setActiveTab(v as typeof ui.activeTab)}
        className="flex h-full flex-col"
      >
        <div className="border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span
              data-testid="platform-editor-badge"
              className="truncate text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400"
            >
              {manifest?.editorBadge ?? manifest?.name ?? 'Platform Editor'}
            </span>
          </div>
          <TabsList className="flex w-full flex-wrap gap-1 h-auto p-1">
            <TabsTrigger value="contact" data-testid="tab-contact-info" className="text-[11px] px-2 py-1">
              Contact Info
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages" className="text-[11px] px-2 py-1">
              {project.archetype === 'ephemeral_story'
                ? 'Story'
                : project.archetype === 'social_post'
                  ? 'Post'
                  : project.archetype === 'call_screen'
                    ? 'Call'
                    : 'Messages'}
            </TabsTrigger>
            <TabsTrigger value="participants" data-testid="tab-participants" className="text-[11px] px-2 py-1">
              People ({project.cast.length})
            </TabsTrigger>
            <TabsTrigger value="media" data-testid="tab-media" className="text-[11px] px-2 py-1">
              Media
            </TabsTrigger>
            <TabsTrigger value="templates" data-testid="tab-templates" className="text-[11px] px-2 py-1">
              Templates
            </TabsTrigger>
            <TabsTrigger value="characters" data-testid="tab-characters" className="text-[11px] px-2 py-1">
              Characters ({characters.length})
            </TabsTrigger>
            <TabsTrigger value="animation" data-testid="tab-animation" className="text-[11px] px-2 py-1">
              Animation
            </TabsTrigger>
          </TabsList>
          {uploadError && (
            <div
              role="alert"
              data-testid="upload-validation-error"
              className="mt-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {uploadError}
            </div>
          )}
        </div>

        {/* TAB 0: CONTACT INFO */}
        <TabsContent value="contact" className="flex-1 space-y-4 overflow-y-auto p-3.5" data-testid="contact-info-panel">
          {primaryContact && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex items-center gap-3">
                {primaryContact.avatarDataUrl ? (
                  <img
                    src={primaryContact.avatarDataUrl}
                    alt={primaryContact.displayName}
                    className="h-12 w-12 rounded-full object-cover ring-2 ring-indigo-500/30"
                  />
                ) : (
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: primaryContact.avatarFallbackColor }}
                  >
                    {primaryContact.displayName.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {primaryContact.displayName}
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <Camera className="h-3.5 w-3.5" />
                    Upload Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      data-testid="contact-avatar-upload"
                      className="hidden"
                      onChange={(e) => void handleParticipantAvatarUpload(primaryContact, e)}
                    />
                  </label>
                </div>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-400">Contact Name</span>
                <Input
                  data-testid="contact-name-input"
                  value={primaryContact.displayName}
                  onChange={(e) =>
                    upsertParticipant({ ...primaryContact, displayName: e.target.value })
                  }
                  className="h-8 text-xs"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-400">Phone Number / Handle</span>
                <Input
                  data-testid="contact-phone-input"
                  value={primaryContact.phoneOrEmail ?? primaryContact.handle ?? ''}
                  placeholder="+1 (415) 555-0194"
                  onChange={(e) =>
                    upsertParticipant({
                      ...primaryContact,
                      phoneOrEmail: e.target.value,
                      handle: e.target.value,
                    })
                  }
                  className="h-8 text-xs"
                />
              </label>

              <div className="space-y-1.5 text-xs">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    Online Status / Last Seen
                  </span>
                  <Input
                    data-testid="contact-status-input"
                    value={conv.headerState.statusText ?? ''}
                    onChange={(e) => updateHeaderState({ statusText: e.target.value })}
                    placeholder="online"
                    className="h-8 text-xs"
                  />
                </label>
                <div className="flex flex-wrap gap-1">
                  {['online', 'last seen today at 9:41 AM', 'typing...', 'recording audio...'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateHeaderState({ statusText: preset })}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Show Typing Bubble in Chat
                </span>
                <input
                  type="checkbox"
                  data-testid="contact-typing-toggle"
                  checked={ui.isTypingPreview}
                  onChange={(e) => setTypingPreview(e.target.checked)}
                />
              </label>
            </div>
          )}
        </TabsContent>

        {/* TAB 1: CONTENT / MESSAGES */}
        <TabsContent value="messages" className="flex-1 space-y-4 overflow-y-auto p-3.5">
          {project.archetype === 'ephemeral_story' && conv.storyMeta && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Active Slide ({conv.storyMeta.activeSlideIndex + 1}/
                  {conv.storyMeta.slides.length})
                </span>
                <div className="flex gap-1">
                  {conv.storyMeta.slides.map((s, idx) => (
                    <Button
                      key={s.id}
                      type="button"
                      size="sm"
                      variant={
                        conv.storyMeta?.activeSlideIndex === idx ? 'default' : 'outline'
                      }
                      onClick={() => setActiveStorySlide(idx)}
                    >
                      Slide {idx + 1}
                    </Button>
                  ))}
                </div>
              </div>
              {(() => {
                const active =
                  conv.storyMeta.slides[conv.storyMeta.activeSlideIndex] ??
                  conv.storyMeta.slides[0];
                return (
                  <div className="space-y-2.5">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Headline Text
                      <Textarea
                        className="mt-1"
                        value={active.headlineText}
                        onChange={(e) =>
                          updateStorySlide(conv.storyMeta!.activeSlideIndex, {
                            headlineText: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Subtitle
                      <Input
                        className="mt-1"
                        value={active.subText ?? ''}
                        onChange={(e) =>
                          updateStorySlide(conv.storyMeta!.activeSlideIndex, {
                            subText: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Poll Question
                      <Input
                        className="mt-1"
                        value={active.pollQuestion ?? ''}
                        onChange={(e) =>
                          updateStorySlide(conv.storyMeta!.activeSlideIndex, {
                            pollQuestion: e.target.value,
                          })
                        }
                      />
                    </label>
                  </div>
                );
              })()}
            </div>
          )}

          {project.archetype === 'social_post' && conv.postMeta && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Location Tag
                <Input
                  className="mt-1"
                  value={conv.postMeta.locationLabel ?? ''}
                  onChange={(e) => updatePostMeta({ locationLabel: e.target.value })}
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Post Caption
                <Textarea
                  className="mt-1"
                  value={conv.postMeta.caption}
                  onChange={(e) => updatePostMeta({ caption: e.target.value })}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Likes
                  <Input
                    type="number"
                    className="mt-1"
                    value={conv.postMeta.likeCount}
                    onChange={(e) =>
                      updatePostMeta({ likeCount: Number(e.target.value) || 0 })
                    }
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Aspect Ratio
                  <select
                    value={conv.postMeta.aspectRatio}
                    onChange={(e) =>
                      updatePostMeta({
                        aspectRatio: e.target.value as '1:1' | '4:5',
                      })
                    }
                    className="mt-1 flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="4:5">4:5 Portrait</option>
                    <option value="1:1">1:1 Square</option>
                  </select>
                </label>
              </div>
              <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium dark:border-slate-800">
                <span>Simulate &ldquo;...more&rdquo; truncation</span>
                <input
                  type="checkbox"
                  checked={conv.postMeta.simulateMoreCutoff}
                  onChange={(e) =>
                    updatePostMeta({ simulateMoreCutoff: e.target.checked })
                  }
                />
              </label>
            </div>
          )}

          {project.archetype === 'call_screen' && conv.callMeta && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Call Platform Skin
                <select
                  value={conv.callMeta.callPlatform}
                  onChange={(e) =>
                    updateCallMeta({
                      callPlatform: e.target.value as NonNullable<
                        typeof conv.callMeta
                      >['callPlatform'],
                    })
                  }
                  className="mt-1 flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="whatsapp-voice">WhatsApp Voice Call</option>
                  <option value="whatsapp-video">WhatsApp Video Call</option>
                  <option value="ios-phone">iPhone Call</option>
                  <option value="facetime">FaceTime</option>
                  <option value="instagram-video">Instagram Video Call</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Call State
                <select
                  value={conv.callMeta.direction}
                  onChange={(e) =>
                    updateCallMeta({
                      direction: e.target.value as 'incoming' | 'outgoing' | 'active',
                    })
                  }
                  className="mt-1 flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="incoming">Incoming Ringing</option>
                  <option value="outgoing">Outgoing Calling</option>
                  <option value="active">Active Connected Timer</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Header Subtitle
                <Input
                  className="mt-1"
                  value={conv.callMeta.callStateLabel}
                  onChange={(e) => updateCallMeta({ callStateLabel: e.target.value })}
                />
              </label>
            </div>
          )}

          {/* Chat Thread Controls */}
          {project.archetype === 'chat_thread' && (
            <>
              {conv.groupMeta && (
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                  <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Group / Channel Name
                    <Input
                      className="mt-1 h-8 bg-white dark:bg-slate-950"
                      value={conv.groupMeta.groupName}
                      onChange={(e) => updateGroupMeta({ groupName: e.target.value })}
                    />
                  </label>
                </div>
              )}

              {/* Quick Composer */}
              <form
                onSubmit={handleAddMessage}
                className="space-y-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/20"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Add Message
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      data-testid="ai-magic-write-btn"
                      onClick={() => setAiModalOpen(true)}
                      className="h-7 px-2 text-[11px] text-indigo-700 dark:text-indigo-300"
                    >
                      <Wand2 className="h-3 w-3" />
                      AI Magic Write
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onOpenScriptImport}
                      className="h-7 px-2 text-[11px] text-indigo-700 dark:text-indigo-300"
                    >
                      <Sparkles className="h-3 w-3" />
                      Paste Script
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Message sender"
                    value={effectiveSenderId}
                    onChange={(e) => setComposerSenderId(e.target.value)}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
                  >
                    {project.cast.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName} {p.id === conv.selfParticipantId ? '(You)' : ''}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Message type"
                    value={composerType}
                    onChange={(e) => setComposerType(e.target.value as MessageType)}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(manifest?.capabilities.supportedMessageTypes ?? ['text']).map(
                      (t) => (
                        <option key={t} value={t}>
                          {t.replace('_', ' ')}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <Textarea
                  aria-label="Message text"
                  placeholder={
                    composerType === 'unread_divider'
                      ? '1 UNREAD MESSAGE'
                      : composerType === 'date_separator'
                        ? 'Yesterday / November 25'
                        : 'Type dialogue or caption (Enter for line breaks)...'
                  }
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  className="min-h-[66px] bg-white text-xs dark:bg-slate-950"
                />

                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-[10px] font-medium text-slate-500">
                    Quick emoji:
                  </span>
                  {['😊', '😂', '❤️', '👍', '🔥', '🎉', '🙏', '👀'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      aria-label={`Insert emoji ${em}`}
                      onClick={() => setComposerText((prev) => `${prev}${em}`)}
                      className="rounded px-1.5 py-0.5 text-xs hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Input
                    aria-label="Message timestamp"
                    value={composerTime}
                    onChange={(e) => setComposerTime(e.target.value)}
                    placeholder="9:42 AM"
                    className="h-8 bg-white text-xs dark:bg-slate-950"
                  />
                  <select
                    aria-label="Read receipt status"
                    value={composerReceipt}
                    onChange={(e) =>
                      setComposerReceipt(e.target.value as ReadReceiptStatus)
                    }
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="read">Read (Blue)</option>
                    <option value="delivered">Delivered</option>
                    <option value="sent">Sent</option>
                    <option value="none">No Receipt</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Forwarded status"
                    value={composerForwarded}
                    onChange={(e) =>
                      setComposerForwarded(
                        e.target.value as 'none' | 'forwarded' | 'frequently_forwarded'
                      )
                    }
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="none">Not Forwarded</option>
                    <option value="forwarded">Forwarded</option>
                    <option value="frequently_forwarded">Forwarded Many Times</option>
                  </select>
                  {conv.messages.some((m) => m.senderId !== 'system') && (
                    <select
                      aria-label="Reply to message"
                      value={composerReplyToId}
                      onChange={(e) => setComposerReplyToId(e.target.value)}
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="">No reply quote</option>
                      {conv.messages
                        .filter((m) => m.senderId !== 'system' && m.text)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            Reply to: {(m.text ?? '').slice(0, 28)}
                          </option>
                        ))}
                    </select>
                  )}
                </div>

                {composerType === 'call_event' && (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Call outcome"
                      value={composerCallOutcome}
                      onChange={(e) =>
                        setComposerCallOutcome(
                          e.target.value as 'answered' | 'missed' | 'declined'
                        )
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="missed">Missed Call</option>
                      <option value="answered">Answered Call</option>
                      <option value="declined">Declined Call</option>
                    </select>
                    <select
                      aria-label="Call media type"
                      value={composerCallMedia}
                      onChange={(e) =>
                        setComposerCallMedia(e.target.value as 'voice' | 'video')
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="voice">Voice Call</option>
                      <option value="video">Video Call</option>
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Button
                    type="submit"
                    variant="gradient"
                    size="sm"
                    className="flex-1"
                    data-testid="add-message-btn"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to Chat
                  </Button>
                  <label
                    title="Attach image"
                    className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </form>

              {/* Message List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Timeline ({conv.messages.length} items)
                  </span>
                  {conv.messages.length > 0 && (
                    <button
                      type="button"
                      onClick={onRequestClearAll}
                      className="text-[11px] font-medium text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {conv.messages.map((m, idx) => {
                  const sender = project.cast.find((p) => p.id === m.senderId);
                  return (
                    <div
                      key={m.id}
                      data-testid={`message-row-${m.id}`}
                      className={cn(
                        'rounded-xl border p-2.5 text-xs transition-colors',
                        ui.selectedMessageId === m.id
                          ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                          {m.senderId === 'system'
                            ? 'System'
                            : sender?.displayName ?? 'Sender'}{' '}
                          <span className="font-normal text-slate-400">
                            • {m.type}
                          </span>
                        </span>
                        <div className="flex items-center gap-0.5">
                          {m.senderId !== 'system' && (
                            <button
                              type="button"
                              onClick={() => switchMessageSender(m.id)}
                              title="Switch sender"
                              aria-label="Switch sender"
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <ArrowLeftRight className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => duplicateMessage(m.id)}
                            title="Duplicate message"
                            aria-label="Duplicate message"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveMessage(m.id, 'up')}
                            disabled={idx === 0}
                            aria-label="Move message up"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveMessage(m.id, 'down')}
                            disabled={idx === conv.messages.length - 1}
                            aria-label="Move message down"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMessage(m.id)}
                            aria-label="Delete message"
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={1}
                        aria-label="Edit message content"
                        value={m.text ?? ''}
                        onChange={(e) =>
                          updateMessage(m.id, { text: e.target.value })
                        }
                        className="mt-1.5 w-full resize-y rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                      />

                      {m.senderId !== 'system' && (
                        <div className="mt-1.5 space-y-1.5">
                          <div className="grid grid-cols-3 gap-1">
                            <select
                              aria-label="Edit sender for message"
                              value={m.senderId}
                              onChange={(e) =>
                                updateMessage(m.id, { senderId: e.target.value })
                              }
                              className="h-6 rounded border border-slate-200 bg-slate-50 px-1 text-[10px] dark:border-slate-700 dark:bg-slate-950"
                            >
                              {project.cast.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.displayName} {p.id === conv.selfParticipantId ? '(You)' : ''}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label="Edit type for message"
                              value={m.type}
                              onChange={(e) =>
                                updateMessage(m.id, { type: e.target.value as MessageType })
                              }
                              className="h-6 rounded border border-slate-200 bg-slate-50 px-1 text-[10px] dark:border-slate-700 dark:bg-slate-950"
                            >
                              {(manifest?.capabilities.supportedMessageTypes ?? ['text']).map((t) => (
                                <option key={t} value={t}>
                                  {t.replace('_', ' ')}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label="Edit reply quote for message"
                              value={m.replyToMessageId ?? ''}
                              onChange={(e) =>
                                updateMessage(m.id, {
                                  replyToMessageId: e.target.value || undefined,
                                })
                              }
                              className="h-6 rounded border border-slate-200 bg-slate-50 px-1 text-[10px] dark:border-slate-700 dark:bg-slate-950"
                            >
                              <option value="">No reply</option>
                              {conv.messages
                                .filter((other) => other.id !== m.id && other.senderId !== 'system' && other.text)
                                .map((other) => (
                                  <option key={other.id} value={other.id}>
                                    ↩ {(other.text ?? '').slice(0, 18)}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-0.5">
                              {['❤️', '😂', '😮', '👍', '🔥'].map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => toggleMessageReaction(m.id, emoji)}
                                  className={cn(
                                    'rounded px-1 py-0.5 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer',
                                    m.reactions.some((r) => r.emoji === emoji) &&
                                      'bg-indigo-100 dark:bg-indigo-900/60'
                                  )}
                                >
                                  {emoji}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  updateMessage(m.id, {
                                    forwardedLabel:
                                      m.forwardedLabel === 'forwarded'
                                        ? 'frequently_forwarded'
                                        : m.forwardedLabel === 'frequently_forwarded'
                                          ? 'none'
                                          : 'forwarded',
                                  })
                                }
                                aria-label="Toggle forwarded badge"
                                className={cn(
                                  'ml-1 rounded border px-1.5 py-0.5 text-[10px] font-medium cursor-pointer',
                                  m.forwardedLabel && m.forwardedLabel !== 'none'
                                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                    : 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700'
                                )}
                              >
                                {m.forwardedLabel === 'frequently_forwarded' ? 'Fwd 2x' : 'Fwd'}
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <select
                                aria-label="Receipt status for message"
                                value={m.readReceipt.status}
                                onChange={(e) =>
                                  updateMessage(m.id, {
                                    readReceipt: {
                                      ...m.readReceipt,
                                      status: e.target.value as ReadReceiptStatus,
                                    },
                                  })
                                }
                                className="h-6 rounded border border-slate-200 bg-slate-50 px-1 text-[10px] dark:border-slate-700 dark:bg-slate-950"
                              >
                                <option value="read">Read</option>
                                <option value="delivered">Delivered</option>
                                <option value="sent">Sent</option>
                                <option value="none">None</option>
                              </select>
                              <input
                                type="text"
                                aria-label="Edit message timestamp"
                                value={m.timestampLabel}
                                onChange={(e) =>
                                  updateMessage(m.id, { timestampLabel: e.target.value })
                                }
                                className="w-16 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-right text-[11px] dark:border-slate-700 dark:bg-slate-950"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </TabsContent>

        {/* TAB 2: PARTICIPANTS / CAST */}
        <TabsContent value="participants" className="flex-1 space-y-3 overflow-y-auto p-3.5">
          <form onSubmit={handleAddParticipant} className="flex gap-2">
            <Input
              aria-label="New participant name"
              placeholder="Add participant name..."
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              className="h-8 text-xs"
            />
            <Button type="submit" size="sm" variant="outline">
              <UserPlus className="h-3.5 w-3.5" />
            </Button>
          </form>

          <div className="space-y-2.5">
            {project.cast.map((p) => {
              const isSelf = p.id === conv.selfParticipantId;
              return (
                <div
                  key={p.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {p.avatarDataUrl ? (
                        <img
                          src={p.avatarDataUrl}
                          alt={p.displayName}
                          className="h-7 w-7 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: p.avatarFallbackColor }}
                        >
                          {p.displayName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <span className="text-xs font-semibold">
                        {isSelf ? 'Outgoing Side (You)' : 'Incoming Participant'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <label
                        title="Upload profile photo"
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                      >
                        <Camera className="h-3 w-3" />
                        <span>Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          aria-label={`Upload photo for ${p.displayName}`}
                          onChange={(e) => handleParticipantAvatarUpload(p, e)}
                          className="sr-only"
                        />
                      </label>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px]"
                        onClick={() =>
                          void saveCharacter({
                            id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                            characterName: p.displayName,
                            displayName: p.displayName,
                            username: p.handle || `@${p.displayName.toLowerCase().replace(/\s+/g, '')}`,
                            avatarDataUrl: p.avatarDataUrl,
                            description: p.bioStatus || '',
                            preferredRole: isSelf ? 'self' : 'contact',
                            colorHex: p.avatarFallbackColor || '#4F46E5',
                          })
                        }
                      >
                        Save Persona
                      </Button>
                      {!isSelf && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => setSelfParticipant(p.id)}
                        >
                          Make You
                        </Button>
                      )}
                      {!isSelf && project.cast.length > 2 && (
                        <button
                          type="button"
                          onClick={() => deleteParticipant(p.id)}
                          aria-label={`Remove ${p.displayName}`}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      aria-label={`Display name for ${p.displayName}`}
                      value={p.displayName}
                      onChange={(e) =>
                        upsertParticipant({ ...p, displayName: e.target.value })
                      }
                      className="h-8 text-xs"
                    />
                    <select
                      aria-label={`Verification badge for ${p.displayName}`}
                      value={p.verifiedBadge}
                      onChange={(e) =>
                        upsertParticipant({
                          ...p,
                          verifiedBadge: e.target.value as VerificationBadgeType,
                        })
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="none">No Badge</option>
                      <option value="blue">Blue Verified</option>
                      <option value="business_green">Green Business</option>
                      <option value="bot">BOT / APP</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>
        {/* TAB 3: MEDIA & RICH ATTACHMENTS */}
        <TabsContent value="media" className="flex-1 space-y-3 overflow-y-auto p-3.5" data-testid="media-panel">
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <ImagePlus className="mx-auto mb-2 h-6 w-6 text-indigo-500" />
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Insert Photo Attachment
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Adds an image message directly into the live preview.
            </p>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
              <ImagePlus className="h-3.5 w-3.5" />
              Choose Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => void handleImageUpload(e)}
              />
            </label>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="font-semibold text-slate-900 dark:text-white">Quick Rich Attachments</p>

            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                min={1}
                max={300}
                aria-label="Voice note duration seconds"
                value={mediaVoiceSecs}
                onChange={(e) => setMediaVoiceSecs(Math.max(1, Number(e.target.value) || 14))}
                className="h-8 w-20 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="insert-voice-note-btn"
                className="flex-1 text-xs"
                onClick={() =>
                  addMessage({
                    senderId: effectiveSenderId,
                    type: 'voice_note',
                    text: 'Voice message',
                    voiceDurationSeconds: mediaVoiceSecs,
                    timestampLabel: composerTime.trim() || '9:42 AM',
                    readStatus: composerReceipt,
                  })
                }
              >
                + Voice Note ({mediaVoiceSecs}s)
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <Input
                aria-label="Document filename"
                value={mediaDocName}
                onChange={(e) => setMediaDocName(e.target.value)}
                className="h-8 flex-1 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="insert-document-btn"
                onClick={() =>
                  addMessage({
                    senderId: effectiveSenderId,
                    type: 'document',
                    text: mediaDocName || 'Document.pdf',
                    docFileName: mediaDocName || 'Document.pdf',
                    timestampLabel: composerTime.trim() || '9:42 AM',
                    readStatus: composerReceipt,
                  })
                }
              >
                + Doc
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <Input
                aria-label="Location place name"
                value={mediaLocationName}
                onChange={(e) => setMediaLocationName(e.target.value)}
                className="h-8 flex-1 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="insert-location-btn"
                onClick={() =>
                  addMessage({
                    senderId: effectiveSenderId,
                    type: 'location',
                    text: mediaLocationName,
                    locationPlace: mediaLocationName,
                    timestampLabel: composerTime.trim() || '9:42 AM',
                    readStatus: composerReceipt,
                  })
                }
              >
                + Location
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <Input
                aria-label="Shared contact name"
                value={mediaContactName}
                onChange={(e) => setMediaContactName(e.target.value)}
                className="h-8 flex-1 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="insert-contact-card-btn"
                onClick={() =>
                  addMessage({
                    senderId: effectiveSenderId,
                    type: 'contact_card',
                    text: mediaContactName,
                    contactName: mediaContactName,
                    contactPhone: '+1 (415) 555-0194',
                    timestampLabel: composerTime.trim() || '9:42 AM',
                    readStatus: composerReceipt,
                  })
                }
              >
                + Contact
              </Button>
            </div>

            <div className="space-y-1.5 pt-1">
              <Input
                aria-label="Link preview title"
                value={mediaLinkTitle}
                onChange={(e) => setMediaLinkTitle(e.target.value)}
                className="h-8 text-xs"
              />
              <div className="flex items-center gap-1.5">
                <Input
                  aria-label="Link preview URL"
                  value={mediaLinkUrl}
                  onChange={(e) => setMediaLinkUrl(e.target.value)}
                  className="h-8 flex-1 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="insert-link-preview-btn"
                  onClick={() =>
                    addMessage({
                      senderId: effectiveSenderId,
                      type: 'link_preview',
                      text: mediaLinkUrl,
                      linkUrl: mediaLinkUrl,
                      linkTitle: mediaLinkTitle,
                      linkDomain: 'chatforge.studio',
                      timestampLabel: composerTime.trim() || '9:42 AM',
                      readStatus: composerReceipt,
                    })
                  }
                >
                  + Link
                </Button>
              </div>
            </div>
          </div>

          {conv.messages.some((m) => m.attachments.some((a) => a.previewDataUrl)) && (
            <div className="space-y-1.5 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800">
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                Uploaded Media in Chat
              </p>
              <div className="grid grid-cols-3 gap-2">
                {conv.messages.flatMap((m) =>
                  m.attachments
                    .filter((a) => a.previewDataUrl)
                    .map((a) => (
                      <div key={a.id} className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                        <img
                          src={a.previewDataUrl}
                          alt={a.caption || 'Chat upload'}
                          className="h-16 w-full object-cover"
                        />
                      </div>
                    ))
                )}
              </div>
            </div>
          )}
        </TabsContent>

        {/* TAB 4: TEMPLATES */}
        <TabsContent value="templates" className="flex-1 space-y-2.5 overflow-y-auto p-3.5" data-testid="templates-panel">
          {[...STARTER_TEMPLATES, ...BUILTIN_TEMPLATES].slice(0, 6).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left transition-colors hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-900/50 cursor-pointer"
            >
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{tpl.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">{tpl.description}</p>
            </button>
          ))}
        </TabsContent>

        {/* TAB 5: REUSABLE CHARACTER LIBRARY */}
        <TabsContent value="characters" className="flex-1 space-y-3 overflow-y-auto p-3.5" data-testid="character-library-panel">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newCharName.trim()) return;
              const existing = editingCharId
                ? characters.find((c) => c.id === editingCharId)
                : undefined;
              await saveCharacter({
                id:
                  editingCharId ||
                  `char_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                characterName: newCharName.trim(),
                displayName: newCharName.trim(),
                username:
                  newCharHandle.trim() ||
                  `@${newCharName.trim().toLowerCase().replace(/\s+/g, '')}`,
                avatarDataUrl: newCharAvatarDataUrl,
                description: newCharDesc.trim(),
                preferredRole: newCharRole,
                colorHex: newCharColor,
                createdAt: existing?.createdAt,
              });
              setEditingCharId(null);
              setNewCharName('');
              setNewCharHandle('');
              setNewCharDesc('');
              setNewCharAvatarDataUrl(undefined);
              setNewCharRole('contact');
            }}
            className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-900 dark:text-white">
                {editingCharId ? 'Edit Reusable Character' : 'Create Reusable Character'}
              </p>
              {editingCharId && (
                <button
                  type="button"
                  data-testid="cancel-edit-character-btn"
                  onClick={() => {
                    setEditingCharId(null);
                    setNewCharName('');
                    setNewCharHandle('');
                    setNewCharDesc('');
                    setNewCharAvatarDataUrl(undefined);
                    setNewCharRole('contact');
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              {newCharAvatarDataUrl ? (
                <img
                  src={newCharAvatarDataUrl}
                  alt={newCharName || 'Character avatar'}
                  className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-indigo-500/40"
                />
              ) : (
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: newCharColor }}
                >
                  {(newCharName || 'CH').slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Camera className="h-3 w-3" />
                  <span>{newCharAvatarDataUrl ? 'Change Avatar' : 'Upload Avatar'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    data-testid="character-avatar-upload"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        setUploadError(null);
                        const dataUrl = await validateImageFileUpload(file);
                        setNewCharAvatarDataUrl(dataUrl);
                      } catch (err) {
                        setUploadError(
                          err instanceof Error ? err.message : 'Invalid avatar image.'
                        );
                      }
                    }}
                  />
                </label>
                {newCharAvatarDataUrl && (
                  <button
                    type="button"
                    onClick={() => setNewCharAvatarDataUrl(undefined)}
                    className="rounded px-1.5 py-0.5 text-[10px] text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Input
                aria-label="Character display name"
                placeholder="Name (e.g. Jordan Lee)"
                value={newCharName}
                onChange={(e) => setNewCharName(e.target.value)}
                className="h-8 text-xs"
              />
              <Input
                aria-label="Character username"
                placeholder="@username"
                value={newCharHandle}
                onChange={(e) => setNewCharHandle(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                aria-label="Character description"
                placeholder="Role or personality bio..."
                value={newCharDesc}
                onChange={(e) => setNewCharDesc(e.target.value)}
                className="h-8 flex-1 text-xs"
              />
              <select
                aria-label="Character default role"
                value={newCharRole}
                onChange={(e) =>
                  setNewCharRole(e.target.value as 'contact' | 'self' | 'group_member')
                }
                className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="contact">Contact</option>
                <option value="self">You</option>
                <option value="group_member">Group</option>
              </select>
              <input
                type="color"
                aria-label="Character badge color"
                value={newCharColor}
                onChange={(e) => setNewCharColor(e.target.value)}
                className="h-8 w-8 cursor-pointer rounded border border-slate-200 bg-transparent p-0.5"
              />
            </div>
            <Button type="submit" size="sm" variant="gradient" className="w-full" data-testid="create-character-btn">
              <UserPlus className="h-3.5 w-3.5" />
              {editingCharId ? 'Update Character' : 'Save Character (Free)'}
            </Button>
          </form>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 flex-1 text-[11px]"
              onClick={() => {
                const blob = new Blob([JSON.stringify(characters, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'chatforge-characters.json';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 5000);
              }}
            >
              Export JSON
            </Button>
            <label className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
              Import JSON
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    const parsed = JSON.parse(await f.text());
                    if (Array.isArray(parsed)) {
                      await importCharacters(parsed);
                    }
                  } catch {
                    setUploadError('Invalid character collection JSON.');
                  }
                }}
              />
            </label>
          </div>

          <div className="space-y-2">
            {characters.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-[11px] text-slate-500 dark:border-slate-800">
                No saved characters yet. Create reusable personas here to cast them across any generator.
              </p>
            ) : (
              characters.map((ch) => (
                <div
                  key={ch.id}
                  data-testid={`character-card-${ch.id}`}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {ch.avatarDataUrl ? (
                        <img
                          src={ch.avatarDataUrl}
                          alt={ch.displayName}
                          className="h-8 w-8 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{ backgroundColor: ch.colorHex }}
                        >
                          {ch.displayName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">
                          {ch.displayName}
                        </p>
                        <p className="truncate text-[10px] text-slate-500">
                          {ch.username}
                          {ch.description ? ` • ${ch.description}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit character ${ch.displayName}`}
                        onClick={() => {
                          setEditingCharId(ch.id);
                          setNewCharName(ch.displayName);
                          setNewCharHandle(ch.username ?? '');
                          setNewCharDesc(ch.description ?? '');
                          setNewCharColor(ch.colorHex || '#4F46E5');
                          setNewCharAvatarDataUrl(ch.avatarDataUrl);
                          setNewCharRole(ch.preferredRole);
                        }}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Duplicate character ${ch.displayName}`}
                        onClick={() => void duplicateCharacter(ch.id)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete character ${ch.displayName}`}
                        onClick={() => void deleteCharacter(ch.id)}
                        className="rounded p-1 text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-1 text-[10px]"
                      onClick={() => applyCharacterToConversation(ch.id, 'contact')}
                    >
                      <UserCheck className="h-3 w-3" /> Use as Contact
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-1.5 text-[10px]"
                      onClick={() => applyCharacterToConversation(ch.id, 'self')}
                    >
                      Use as You
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-1.5 text-[10px]"
                      onClick={() => applyCharacterToConversation(ch.id, 'add_member')}
                    >
                      + Member
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </TabsContent>

        {/* TAB 6: ANIMATION */}
        <TabsContent value="animation" className="flex-1 space-y-3 overflow-y-auto p-3.5" data-testid="animation-panel">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
            <label className="flex items-center justify-between font-medium text-slate-800 dark:text-slate-200">
              <span>Show Timeline Video Bar</span>
              <input
                type="checkbox"
                checked={ui.isTimelineOpen}
                onChange={(e) => setTimelineOpen(e.target.checked)}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Message Pacing Delay (ms)
              </span>
              <Input
                type="number"
                min={300}
                max={4000}
                step={100}
                value={project.timeline.defaultMessageDelayMs}
                onChange={(e) => setTimelineDelayMs(Math.max(300, Number(e.target.value) || 900))}
                className="h-8 text-xs"
              />
            </label>
          </div>
        </TabsContent>
      </Tabs>
      <AiMagicWriteModal open={aiModalOpen} onOpenChange={setAiModalOpen} />
    </div>
  );
}
