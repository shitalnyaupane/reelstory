'use client';

import dynamic from 'next/dynamic';
import { useMemo, useRef, useState } from 'react';
import {
  buildSingleFilmDocument,
  type SingleFilmLayout,
} from '@reelstory/templates';
import type { ArtworkOverride, Movie } from '@reelstory/validation';
import type { FilmWithActivity } from '@/data/mockFilms';
import { ArtworkRow } from '@/components/ArtworkRow';

const ArtworkPicker = dynamic(
  () => import('@/components/ArtworkPicker').then((mod) => mod.ArtworkPicker),
  { ssr: false }
);
import {
  artworkRowState,
  layoutEmitsBackdrop,
  showsArtworkRows,
  type ArtworkKind,
  type StudioMode,
  type StudioTemplateId,
} from '@/lib/artwork';

interface ArtworkControlsProps {
  mode: StudioMode;
  movie: Movie;
  film: FilmWithActivity;
  layout: SingleFilmLayout;
  templateId: StudioTemplateId;
  onChange: (next: ArtworkOverride | undefined) => void;
}

export function ArtworkControls({
  mode,
  movie,
  film,
  layout,
  templateId,
  onChange,
}: ArtworkControlsProps) {
  const [openKind, setOpenKind] = useState<ArtworkKind | null>(null);
  const posterRef = useRef<HTMLButtonElement>(null);
  const backdropRef = useRef<HTMLButtonElement>(null);

  const layoutHasBackdrop = useMemo(
    () => layoutEmitsBackdrop(layout, templateId),
    [layout, templateId],
  );

  const previewDocument = useMemo(
    () =>
      buildSingleFilmDocument(film.movie, film.activity, {
        layout,
        templateId,
      }),
    [film, layout, templateId],
  );

  if (!showsArtworkRows(mode)) return null;

  const posterRow = artworkRowState(movie, 'poster', layoutHasBackdrop);
  const backdropRow = artworkRowState(movie, 'backdrop', layoutHasBackdrop);

  return (
    <div className="flex w-full flex-col gap-3">
      <ArtworkRow
        kind="poster"
        movie={movie}
        disabled={posterRow.disabled}
        hint={posterRow.hint}
        onOpen={() => setOpenKind('poster')}
        buttonRef={posterRef}
      />
      <ArtworkRow
        kind="backdrop"
        movie={movie}
        disabled={backdropRow.disabled}
        hint={backdropRow.hint}
        onOpen={() => setOpenKind('backdrop')}
        buttonRef={backdropRef}
      />

      {openKind && (
        <ArtworkPicker
          key={openKind}
          kind={openKind}
          movie={movie}
          override={movie.artworkOverride}
          previewDocument={previewDocument}
          onChange={onChange}
          onClose={() => setOpenKind(null)}
        />
      )}
    </div>
  );
}
