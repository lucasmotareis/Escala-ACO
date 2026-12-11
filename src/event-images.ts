import { DEMO_EVENT_IMAGE_ID, type Oportunidade } from './domain';

export type EventImage = { id: string; nome: string; src: string; alt?: string };
export type EventImageLibrary = {
  images: EventImage[];
  status: 'loading' | 'ready' | 'unavailable';
  upload: (file: File, eventTitle: string) => Promise<EventImage>;
};

export const DEMO_EVENT_IMAGE: EventImage = {
  id: DEMO_EVENT_IMAGE_ID,
  nome: 'Feira municipal',
  src: '/imagens-eventos/feira-municipal.webp',
  alt: 'Feira municipal ao ar livre, com tendas e árvores',
};

export const EVENT_IMAGE_TYPES = 'image/jpeg,image/png,image/webp';
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_SIDE = 1280;
const STORE = 'imagens';

export function opportunityImageId(opportunity: Oportunidade): string | null {
  if (opportunity.imagemId !== undefined) return opportunity.imagemId;
  return opportunity.id === 'op-2' ? DEMO_EVENT_IMAGE_ID : null;
}

export function getOpportunityImage(opportunity: Oportunidade, images: EventImage[]): EventImage | undefined {
  const imageId = opportunityImageId(opportunity);
  return images.find((image) => image.id === imageId);
}

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('pmto-imagens-de-eventos', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function imageTransaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openLibrary();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = run(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? new Error('Falha no armazenamento da imagem.'));
    });
  } finally {
    database.close();
  }
}

export async function listEventImages(): Promise<EventImage[]> {
  return imageTransaction('readonly', (store) => store.getAll());
}

export async function saveEventImage(file: File, eventTitle: string): Promise<EventImage> {
  if (!EVENT_IMAGE_TYPES.split(',').includes(file.type)) {
    throw new Error('Escolha uma imagem JPG, PNG ou WebP.');
  }
  if (file.size > MAX_FILE_SIZE) throw new Error('Escolha uma imagem de até 10 MB.');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Não foi possível abrir a imagem. Tente outro arquivo.');
  }

  let src: string;
  try {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a imagem neste navegador.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    src = canvas.toDataURL('image/webp', 0.82);
  } finally {
    bitmap.close();
  }

  const nome = (eventTitle.trim() || file.name.replace(/\.[^.]+$/, '').trim() || 'Imagem de evento').slice(0, 100);
  const image = { id: crypto.randomUUID(), nome, src };
  try {
    await imageTransaction('readwrite', (store) => store.add(image));
  } catch {
    throw new Error('Não foi possível salvar a imagem na biblioteca deste navegador.');
  }
  return image;
}
