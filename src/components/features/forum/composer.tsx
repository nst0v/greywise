'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bold, ImagePlus, Italic, Link as LinkIcon, Quote, Smile, EyeOff, X } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { RulesAcceptance, useSafetyState } from '@/components/features/safety/tools';
import { renderForumMarkdown } from '@/modules/forum/markdown';

import { postForum, readForum, uploadForum } from './api';
import styles from './forum.module.css';
import { useDebounced } from './hooks';
import { useForumLabels } from './labels';
import { ForumSheet } from './sheet';

import type { Locale } from '@/i18n/config';
import type { ForumCategory, ForumImage } from '@/modules/forum/types';
import type { ClipboardEvent, FormEvent } from 'react';

const languages = ['ru', 'uk', 'other'] as const;
const emoji = ['❤️', '🔥', '🥹', '😂', '👏', '✨', '🫶', '🥰', '🎶', '🌿', '🤍', '💔'];
const formats = [
  { key: 'bold', before: '**', after: '**', Icon: Bold },
  { key: 'italic', before: '*', after: '*', Icon: Italic },
  { key: 'quote', before: '> ', after: '', Icon: Quote },
  { key: 'spoiler', before: '||', after: '||', Icon: EyeOff },
] as const;

type ComposerMode =
  | { kind: 'new'; categories: ForumCategory[]; category?: number }
  | { kind: 'reply'; thread: number; parent?: number; nickname?: string }
  | { kind: 'edit'; thread?: number; post?: number; body: string; images?: ForumImage[] };

export function Composer({
  locale,
  ownerId,
  open,
  onOpenChange,
  mode,
}: {
  locale: Locale;
  ownerId: number | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: ComposerMode;
}) {
  const t = useTranslations('forum');
  const labels = useForumLabels();
  const queryClient = useQueryClient();
  const router = useRouter();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState(mode.kind === 'edit' ? mode.body : '');
  const [title, setTitle] = useState('');
  const safety = useSafetyState(Boolean(ownerId));
  const [category, setCategory] = useState(
    mode.kind === 'new' ? String(mode.category ?? mode.categories[0]?.id ?? '') : '',
  );
  const [language, setLanguage] = useState<string>(locale);
  const [images, setImages] = useState<ForumImage[]>(
    mode.kind === 'edit' ? (mode.images ?? []) : [],
  );
  const [preview, setPreview] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [storageReady, setStorageReady] = useState(false);
  const draftKey = `forum-draft:${ownerId ?? 'guest'}:${locale}:${mode.kind}:${mode.kind === 'reply' ? `${mode.thread}:${mode.parent ?? 0}` : mode.kind === 'edit' ? (mode.post ?? `t${mode.thread}`) : 'new'}`;
  useEffect(() => {
    if (!open) return;
    try {
      const stored = localStorage.getItem(draftKey);
      if (stored) {
        const draft: unknown = JSON.parse(stored);
        if (typeof draft === 'object' && draft && 'body' in draft && typeof draft.body === 'string')
          setBody(draft.body.slice(0, 5000));
        if (
          typeof draft === 'object' &&
          draft &&
          'title' in draft &&
          typeof draft.title === 'string'
        )
          setTitle(draft.title.slice(0, 200));
      }
    } catch {
      /* Storage is optional in private browsing. */
    }
    setStorageReady(true);
  }, [open, draftKey]);
  useEffect(() => {
    if (!open || !storageReady) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ body, title }));
      } catch {
        /* Keep composing if storage is full. */
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [body, title, open, storageReady, draftKey]);
  const mention =
    body
      .slice(0, textRef.current?.selectionStart ?? body.length)
      .match(/(?:^|\s)@([a-zA-Z0-9_]{2,30})$/u)?.[1] ?? '';
  const debouncedMention = useDebounced(mention);
  const mentions = useQuery({
    queryKey: ['forum', 'mentions', debouncedMention],
    queryFn: () =>
      readForum<{ items: { id: number; nickname: string }[] }>('mentions', {
        q: debouncedMention,
        locale,
      }),
    enabled: open && debouncedMention.length >= 2 && !preview,
  });
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const uploaded: ForumImage[] = [];
      if (files.length + images.length > 4) throw new Error('image_limit');
      for (const file of files) {
        if (
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          file.size > 10 * 1024 * 1024
        )
          throw new Error('image_invalid');
        uploaded.push({ ...(await uploadForum(file, locale)), alt: t('imageAlt') });
      }
      return uploaded;
    },
    onSuccess: (uploaded) => setImages((current) => [...current, ...uploaded].slice(0, 4)),
  });
  const save = useMutation({
    mutationFn: () => {
      const shared = { locale, body, images: images.map((image) => image.id) };
      if (mode.kind === 'new')
        return postForum('createThread', {
          ...shared,
          title,
          category: Number(category),
          language,
        });
      if (mode.kind === 'reply')
        return postForum('reply', {
          ...shared,
          thread: mode.thread,
          ...(mode.parent ? { parent: mode.parent } : {}),
        });
      return postForum('edit', {
        locale,
        body,
        images: images.map((image) => image.id),
        ...(mode.post ? { post: mode.post } : { thread: mode.thread }),
      });
    },
    onSuccess: async (result) => {
      try {
        localStorage.removeItem(draftKey);
      } catch {
        /* Optional local draft storage. */
      }
      setBody('');
      setTitle('');
      setImages([]);
      setStorageReady(false);
      onOpenChange(false);
      await queryClient.invalidateQueries({ queryKey: ['forum'] });
      if (mode.kind === 'new' && result.url) router.push(result.url);
    },
  });
  function insert(before: string, after = '') {
    const field = textRef.current;
    const start = field?.selectionStart ?? body.length;
    const end = field?.selectionEnd ?? start;
    const next = body.slice(0, start) + before + body.slice(start, end) + after + body.slice(end);
    if (next.length > 5000) return;
    setBody(next);
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + before.length, end + before.length);
    });
  }
  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData.files).filter((file) =>
      file.type.startsWith('image/'),
    );
    if (files.length) {
      event.preventDefault();
      if (!upload.isPending) upload.mutate(files);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (body.trim() && body.length <= 5000 && !upload.isPending) save.mutate();
  }
  const heading =
    mode.kind === 'new'
      ? t('newThread')
      : mode.kind === 'edit'
        ? t('edit')
        : mode.nickname
          ? t('replyTo', { nickname: mode.nickname })
          : t('reply');
  return (
    <ForumSheet open={open} onOpenChange={onOpenChange} title={heading}>
      <RulesAcceptance locale={locale} />
      <form className={styles.form} onSubmit={submit}>
        {mode.kind === 'new' ? (
          <>
            <label className={styles.field}>
              {t('threadTitle')}
              <input
                required
                maxLength={200}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <div className={styles.controls}>
              <label>
                {t('category')}
                <select
                  required
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                >
                  {mode.categories.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('language')}
                <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                  {languages.map((value) => (
                    <option key={value} value={value}>
                      {labels[value]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        ) : null}
        <div className={styles.toolbar} role="group" aria-label={t('body')}>
          {formats.map(({ key, before, after, Icon }) => (
            <button
              key={key}
              type="button"
              className={styles.button}
              aria-label={labels[key]}
              title={labels[key]}
              disabled={preview}
              onClick={() => insert(before, after)}
            >
              <Icon aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            className={styles.button}
            aria-label={t('link')}
            title={t('link')}
            onClick={() => setLinkOpen(!linkOpen)}
          >
            <LinkIcon aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.button}
            aria-label={t('emoji')}
            title={t('emoji')}
            onClick={() => setShowEmoji(!showEmoji)}
          >
            <Smile aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.button}
            aria-label={t('images')}
            title={t('images')}
            disabled={images.length >= 4 || upload.isPending}
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.button}
            aria-pressed={preview}
            onClick={() => setPreview(!preview)}
          >
            {preview ? t('write') : t('preview')}
          </button>
        </div>
        {linkOpen ? (
          <fieldset className={styles.form}>
            <legend>{t('link')}</legend>
            <label className={styles.field}>
              {t('linkText')}
              <input value={linkText} onChange={(event) => setLinkText(event.target.value)} />
            </label>
            <label className={styles.field}>
              {t('linkUrl')}
              <input
                type="url"
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
              />
            </label>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                insert(`[${linkText}](${linkUrl})`);
                setLinkOpen(false);
              }}
            >
              {t('save')}
            </button>
          </fieldset>
        ) : null}
        {showEmoji ? (
          <div className={styles.emoji} role="group" aria-label={t('emoji')}>
            {emoji.map((value) => (
              <button
                key={value}
                type="button"
                className={styles.button}
                onClick={() => {
                  insert(value);
                  setShowEmoji(false);
                }}
              >
                {value}
              </button>
            ))}
          </div>
        ) : null}
        {preview ? (
          <div
            className={`${styles.body} ${styles.preview}`}
            dangerouslySetInnerHTML={{ __html: renderForumMarkdown(body) }}
          />
        ) : (
          <label className={styles.field}>
            {t('body')}
            <textarea
              className={styles.composerBody}
              ref={textRef}
              required
              maxLength={5000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              onPaste={paste}
            />
          </label>
        )}
        {!preview && mention.length >= 2 && mentions.data?.items.length ? (
          <ul className={styles.mentions} aria-label={t('mentions')}>
            {mentions.data.items.map((person) => (
              <li key={person.id}>
                <button
                  className={styles.button}
                  type="button"
                  onClick={() => {
                    const caret = textRef.current?.selectionStart ?? body.length;
                    const prefix = body.slice(0, caret).replace(/@\w*$/u, `@${person.nickname} `);
                    setBody((prefix + body.slice(caret)).slice(0, 5000));
                    textRef.current?.focus();
                  }}
                >{`@${person.nickname}`}</button>
              </li>
            ))}
          </ul>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(event) => {
            if (!upload.isPending) upload.mutate(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <div className={styles.attachments}>
          {images.map((image, index) => (
            <div key={image.id} className={styles.imagePreview}>
              <Image src={image.url} alt={image.alt} width={128} height={128} unoptimized />
              <button
                type="button"
                className={styles.button}
                aria-label={t('removeImage', { number: index + 1 })}
                onClick={() => setImages(images.filter((item) => item.id !== image.id))}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        <p className={styles.meta}>{t('imageLimit')}</p>
        <div className={styles.meta}>
          <span>{t('draft')}</span>
          <span>{t('limit', { count: body.length })}</span>
        </div>
        {save.isError ? <p role="alert">{t('errorBody')}</p> : null}
        {upload.isError ? <p role="alert">{t('imageError')}</p> : null}
        {upload.isPending ? <p role="status">{t('loading')}</p> : null}
        <button
          className="pill-button pill-button--ink"
          type="submit"
          disabled={
            save.isPending ||
            safety.data?.rulesAccepted === false ||
            upload.isPending ||
            !body.trim() ||
            (mode.kind === 'new' && !title.trim())
          }
        >
          {save.isPending ? t('sending') : mode.kind === 'edit' ? t('save') : t('send')}
        </button>
      </form>
    </ForumSheet>
  );
}
