import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import * as stylex from '@stylexjs/stylex';
import { EVENT_IMAGE_TYPES, type EventImage, type EventImageLibrary } from './event-images';
import { tokens } from './theme.stylex';
import { Field, Input, Notice, Select } from './ui';

const NO_IMAGE = 'sem-imagem';

export function EventCover({ image, compact = false }: { image?: EventImage; compact?: boolean }) {
  if (!image) return null;
  return (
    <img
      src={image.src}
      alt={image.alt ?? image.nome}
      decoding="async"
      loading="lazy"
      {...stylex.props(s.cover, compact && s.compact)}
    />
  );
}

type PickerProps = {
  id: string;
  library: EventImageLibrary;
  value: string | null;
  title: string;
  onSelect: (imageId: string | null) => void;
  onBusyChange: (busy: boolean) => void;
};

export function EventImagePicker({ id, library, value, title, onSelect, onBusyChange }: PickerProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      onBusyChange(false);
    };
  }, [onBusyChange]);

  const selected = library.images.find((image) => image.id === value);
  const options = [
    { value: NO_IMAGE, label: 'Sem imagem' },
    ...[...library.images].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .map((image) => ({ value: image.id, label: image.nome })),
  ];
  if (value && !selected) options.push({ value, label: 'Imagem indisponível neste navegador' });

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || uploading) return;

    setError('');
    setUploading(true);
    onBusyChange(true);
    try {
      const image = await library.upload(file, title);
      if (active.current) onSelect(image.id);
    } catch (error) {
      if (active.current) setError(error instanceof Error ? error.message : 'Não foi possível salvar a imagem.');
    } finally {
      if (active.current) {
        setUploading(false);
        onBusyChange(false);
      }
    }
  }

  return (
    <div {...stylex.props(s.picker)}>
      <div {...stylex.props(s.fields)}>
        <Field label="Imagem da biblioteca" htmlFor={`${id}-library`}>
          <Select
            id={`${id}-library`}
            ariaLabel="Imagem da biblioteca"
            value={value ?? NO_IMAGE}
            onValueChange={(imageId) => { setError(''); onSelect(imageId === NO_IMAGE ? null : imageId); }}
            options={options}
          />
        </Field>
        <Field label="Enviar nova imagem" htmlFor={`${id}-upload`} hint="JPG, PNG ou WebP. Até 10 MB.">
          <Input
            id={`${id}-upload`}
            type="file"
            accept={EVENT_IMAGE_TYPES}
            aria-describedby={`${id}-upload-hint`}
            disabled={uploading || library.status !== 'ready'}
            onChange={upload}
          />
        </Field>
      </div>
      <p {...stylex.props(s.caption)}>A imagem enviada fica na biblioteca deste navegador para uso em outras oportunidades.</p>
      {uploading && <p role="status" {...stylex.props(s.caption)}>Salvando imagem na biblioteca…</p>}
      {library.status === 'unavailable' && <Notice tone="amber">A biblioteca deste navegador está indisponível para novos envios.</Notice>}
      {error && <div role="alert"><Notice tone="red">{error}</Notice></div>}
      <EventCover image={selected} compact />
    </div>
  );
}

const s = stylex.create({
  cover: {
    display: 'block', width: '100%', aspectRatio: '16 / 9', maxHeight: 248,
    objectFit: 'cover', borderRadius: 8, backgroundColor: tokens.bg,
  },
  compact: { aspectRatio: '2 / 1', maxHeight: 150 },
  picker: { display: 'grid', gap: 12, minWidth: 0 },
  fields: {
    display: 'grid', gridTemplateColumns: { default: '1fr 1fr', '@media (max-width: 560px)': '1fr' },
    alignItems: 'start', gap: 14,
  },
  caption: { color: tokens.muted, fontSize: 12, lineHeight: 1.5 },
});
