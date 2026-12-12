'use client';

import { useEffect, useMemo, useReducer, useState } from 'react';
import {
  buildSingleFilmDocument,
  buildTopFourStoryDocument,
  type SingleFilmLayout,
} from '@reelstory/templates';
import { renderStoryDocumentToSvg } from '@reelstory/renderer';
import type { StoryProject, IStorageAdapter } from '@reelstory/storage';
import type { StoryDocument, StoryElement } from '@reelstory/validation';
import type { FilmWithActivity } from '@/data/mockFilms';
import type { Movie } from '@reelstory/validation';
import { storyLayouts, storyTemplates } from '@reelstory/ui-tokens';
import { StoryExportPanel } from '@/components/StoryExportPanel';
import {
  historyReducer,
  type HistoryState,
} from '@/lib/story-editor-history';
import {
  switchLayout,
  updateElement,
} from '@/lib/story-editor-document';

interface StoryEditorProps {
  film: FilmWithActivity;
  mode: 'single' | 'top4';
  topFourFilms: Movie[];
  topFourTitle: string;
  singleLayout: SingleFilmLayout;
  templateId: string;
  storage: IStorageAdapter;
  storageReady: boolean;
  initialProject: StoryProject | null;
  onBack: () => void;
}

function createDocument(props: StoryEditorProps): StoryDocument {
  if (props.initialProject) return props.initialProject.document;

  if (props.mode === 'top4') {
    const templateId = props.templateId === 'poster-glow' ? 'midnight' : props.templateId;
    const document = buildTopFourStoryDocument(
      props.topFourFilms,
      templateId === 'film-stock' ? 'film-stock' : templateId === 'midnight' ? 'midnight' : 'noir',
      { title: props.topFourTitle }
    );
    if (props.templateId !== 'poster-glow') return document;

    const preset = Object.values(storyTemplates).find(
      (template) => template.id === 'poster-glow'
    );
    if (!preset) return document;
    return {
      ...document,
      templateId: preset.id,
      canvas: { ...document.canvas, backgroundColor: preset.bg },
      elements: document.elements.map((element) => ({
        ...element,
        style: {
          ...element.style,
          fill:
            element.type === 'rating_stars' || element.type === 'date_badge'
              ? preset.accent
              : element.type === 'text' || element.type === 'footer_mark'
                ? preset.text
                : element.style.fill,
        },
      })),
    };
  }

  const allowedTemplate =
    props.templateId === 'film-stock' ||
    props.templateId === 'midnight' ||
    props.templateId === 'poster-glow'
      ? props.templateId
      : 'noir';

  return buildSingleFilmDocument(props.film.movie, props.film.activity, {
    layout: props.singleLayout,
    templateId: allowedTemplate,
  });
}

const editorLayouts = storyLayouts.filter((layout) => layout.id !== 'review');

function inferSingleLayout(
  document: StoryDocument,
  fallback: SingleFilmLayout
): SingleFilmLayout {
  if (document.layoutId) return document.layoutId as SingleFilmLayout;
  if (document.id.includes('-spotlight-')) return 'spotlight';
  if (document.id.includes('-cinematic-')) return 'cinematic';
  if (document.id.includes('-minimal-')) return 'minimal';

  const hasDateHeader = document.elements.some((element) => element.id === 'el-date-header');
  const hasMeta = document.elements.some((element) => element.id === 'el-meta');
  const hasStars = document.elements.some((element) => element.id === 'el-stars');
  const hasReview = document.elements.some((element) => element.id === 'el-review');
  if (hasDateHeader && hasStars && !hasMeta) return 'minimal';
  if (!hasDateHeader && !hasStars && !hasReview) return 'cinematic';
  if (hasDateHeader && hasMeta) return 'spotlight';
  return fallback;
}

function getElementLabel(element: StoryElement): string {
  if (element.id.includes('reviewer')) return 'Reviewer label';
  if (element.id.includes('review')) return 'Review';
  if (element.id.includes('title')) return 'Headline';
  if (element.id.includes('meta')) return 'Film meta';
  if (element.id.includes('label')) return 'Film label';
  if (element.type === 'date_badge') return 'Eyebrow';
  if (element.type === 'footer_mark') return 'Signature';
  return 'Text';
}

export function StoryEditor(props: StoryEditorProps) {
  const initialDocument = useMemo(() => createDocument(props), [props]);
  const [history, dispatch] = useReducer(
    historyReducer,
    initialDocument,
    (document): HistoryState => ({
      past: [],
      present: document,
      future: [],
      lastGroup: null,
    })
  );
  const [projects, setProjects] = useState<StoryProject[]>([]);
  const [projectState, setProjectState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [projectId, setProjectId] = useState(props.initialProject?.id ?? initialDocument.id);
  const document = history.present;
  const activeLayout = inferSingleLayout(document, props.singleLayout);
  const svg = useMemo(() => renderStoryDocumentToSvg(document), [document]);
  const editableElements = document.elements.filter(
    (element) =>
      element.type === 'text' ||
      element.type === 'date_badge' ||
      element.type === 'footer_mark'
  );

  useEffect(() => {
    let active = true;
    if (!props.storageReady) return;

    setProjectState('loading');
    props.storage
      .getProjects()
      .then((savedProjects) => {
        if (!active) return;
        setProjects(savedProjects);
        setProjectState('ready');
      })
      .catch(() => {
        if (!active) return;
        setProjectState('error');
      });

    return () => {
      active = false;
    };
  }, [props.storage, props.storageReady]);

  const updateDocument = (next: StoryDocument, group: string) => {
    dispatch({ type: 'update', document: next, group });
    setMessage(null);
    setErrorMessage(null);
  };

  const handleLayoutSelect = (nextLayout: SingleFilmLayout) => {
    if (props.mode !== 'single') return;
    if (activeLayout === nextLayout) return;
    const nextDocument = switchLayout(
      document,
      props.film.movie,
      props.film.activity,
      nextLayout
    );
    updateDocument(nextDocument, `layout-${nextLayout}-${Date.now()}`);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const updatedAt = new Date().toISOString();
      const savedDocument: StoryDocument = {
        ...document,
        metadata: { ...document.metadata, updatedAt },
      };
      const project: StoryProject = {
        id: projectId,
        title: savedDocument.title,
        document: savedDocument,
        updatedAt,
      };
      await props.storage.saveProject(project);
      setProjectId(project.id);
      setProjects(await props.storage.getProjects());
      setMessage('Story saved on this device.');
    } catch {
      setErrorMessage('Could not save this story. Check browser storage and try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenProject = (project: StoryProject) => {
    dispatch({ type: 'replace', document: project.document });
    setProjectId(project.id);
    setMessage(`Opened “${project.title}”.`);
    setErrorMessage(null);
  };

  return (
    <section className="flex flex-col gap-6" aria-labelledby="editor-heading">
      <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={props.onBack}
            className="w-fit min-h-11 text-sm text-muted hover:text-text"
          >
            Back to studio
          </button>
          <div>
            <p className="text-sm text-accent">Story editor</p>
            <h1 id="editor-heading" className="font-display text-4xl font-medium text-text">
              {document.title}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => dispatch({ type: 'undo' })}
            disabled={history.past.length === 0}
            className="min-h-11 border border-line px-4 text-sm text-text hover:bg-surface disabled:opacity-50"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'redo' })}
            disabled={history.future.length === 0}
            className="min-h-11 border border-line px-4 text-sm text-text hover:bg-surface disabled:opacity-50"
          >
            Redo
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !props.storageReady}
            className="min-h-11 bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : 'Save story'}
          </button>
        </div>
      </header>

      {(message || errorMessage) && (
        <p
          role={errorMessage ? 'alert' : 'status'}
          className={`border px-4 py-3 text-sm ${
            errorMessage
              ? 'border-red-700 bg-red-950/40 text-red-100'
              : 'border-line bg-surface text-text'
          }`}
        >
          {errorMessage || message}
        </p>
      )}

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(340px,0.9fr)]">
        <section
          aria-label="Story preview"
          className="flex min-h-[560px] min-w-0 items-center justify-center bg-[#111311] p-4 sm:p-8"
        >
          <div
            className="editor-preview aspect-[9/16] w-full max-w-[390px] overflow-hidden border border-white/15 bg-bg"
            aria-label={`Preview of ${document.title}`}
          >
            <div dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-5">
          {props.mode === 'single' && (
            <section className="border-b border-line pb-5">
              <h2 className="font-display text-2xl text-text">Layout</h2>
              <p className="mt-1 text-sm text-muted">
                Switch layouts without retyping your title or review.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {editorLayouts.map((layout) => {
                  const selected = activeLayout === layout.id;
                  return (
                    <button
                      type="button"
                      key={layout.id}
                      onClick={() => handleLayoutSelect(layout.id as SingleFilmLayout)}
                      aria-pressed={selected}
                      title={layout.description}
                      className={`min-h-11 border px-3 text-left text-sm transition-colors ${
                        selected
                          ? 'border-accent bg-surface text-text'
                          : 'border-line text-muted hover:border-muted hover:text-text'
                      }`}
                    >
                      {layout.name}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="border-b border-line pb-5">
            <h2 className="font-display text-2xl text-text">Text</h2>
            <div className="mt-3 flex flex-col gap-3">
              {editableElements.map((element) => (
                <label key={element.id} className="flex flex-col gap-1.5 text-sm text-text">
                  {getElementLabel(element)}
                  {element.id.includes('review') ? (
                    <textarea
                      id={`editor-${element.id}`}
                      name={`editor-${element.id}`}
                      value={element.content ?? ''}
                      rows={4}
                      onChange={(event) =>
                        updateDocument(
                          updateElement(document, element.id, { content: event.target.value }),
                          `text-${element.id}`
                        )
                      }
                      className="min-h-24 resize-y border border-line bg-bg px-3 py-2 text-text placeholder:text-muted"
                    />
                  ) : (
                    <input
                      id={`editor-${element.id}`}
                      name={`editor-${element.id}`}
                      value={element.content ?? ''}
                      onChange={(event) => {
                        const nextDocument = updateElement(document, element.id, {
                          content: event.target.value,
                        });
                        if (element.id.includes('title')) {
                          nextDocument.title = event.target.value;
                        }
                        updateDocument(nextDocument, `text-${element.id}`);
                      }}
                      className="min-h-11 border border-line bg-bg px-3 text-text"
                    />
                  )}
                </label>
              ))}
            </div>
          </section>

          <StoryExportPanel document={document} />

          <section>
            <h2 className="font-display text-2xl text-text">Saved stories</h2>
            {projectState === 'loading' && (
              <p role="status" className="mt-2 text-sm text-muted">
                Loading saved stories…
              </p>
            )}
            {projectState === 'error' && (
              <p role="alert" className="mt-2 text-sm text-red-200">
                Saved stories could not be loaded. Try refreshing the page.
              </p>
            )}
            {projectState === 'ready' && projects.length === 0 && (
              <p className="mt-2 text-sm text-muted">
                No saved stories yet. Save this edit to reopen it later.
              </p>
            )}
            {projectState === 'ready' && projects.length > 0 && (
              <ul className="mt-3 flex flex-col divide-y divide-line">
                {projects.map((project) => (
                  <li key={project.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 truncate text-sm text-text">{project.title}</span>
                    <button
                      type="button"
                      onClick={() => handleOpenProject(project)}
                      className="min-h-11 shrink-0 px-3 text-sm text-accent hover:bg-surface"
                    >
                      Open
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </section>
  );
}
