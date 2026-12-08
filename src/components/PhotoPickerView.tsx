import { useRef, useState } from 'react';
import { ArrowLeft, Image as ImageIcon, Upload } from 'lucide-react';
import { readLocalImageFile } from '../engine/processImage';
import type { PhotoCategory, PhotoItem } from '../engine/wallpaperStore';

interface PhotoPickerViewProps {
  photos: PhotoItem[];
  onSelectPhoto: (photo: PhotoItem) => void;
  onUploadPhoto: (photo: PhotoItem) => void;
  onBack: () => void;
}

const CATEGORIES: PhotoCategory[] = [
  'Todas',
  'Retratos',
  'Mascotas',
  'Arquitectura',
  'Paisajes',
];

export function PhotoPickerView({
  photos,
  onSelectPhoto,
  onUploadPhoto,
  onBack,
}: PhotoPickerViewProps) {
  const [sourceTab, setSourceTab] = useState<'fotos' | 'dispositivo'>('fotos');
  const [activeCategory, setActiveCategory] = useState<PhotoCategory>('Todas');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visiblePhotos =
    activeCategory === 'Todas'
      ? photos
      : photos.filter((photo) => photo.category === activeCategory);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsReadingFile(true);
    try {
      const dataUrl = await readLocalImageFile(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 32) || 'Mi foto';
      const newPhoto: PhotoItem = {
        id: `upload-${Date.now()}`,
        title: cleanName,
        subtitle: 'Foto local de tu dispositivo',
        category: 'Retratos',
        src: dataUrl,
        capturedDate: 'Hoy',
        isUserUpload: true,
      };
      onUploadPhoto(newPhoto);
      onSelectPhoto(newPhoto);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'No se pudo cargar la foto seleccionada.',
      );
    } finally {
      setIsReadingFile(false);
      e.target.value = '';
    }
  };

  return (
    <section aria-label="Añadir fondo nuevo" className="space-y-6">
      {/* Top navigation & explicit top-left "Fotos" selector per Step 3 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a Fondo de pantalla"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white dark:bg-[#171B24] border border-black/5 dark:border-white/10 text-[#11141A] dark:text-white hover:bg-slate-100 dark:hover:bg-[#202634] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Prominent "Fotos" button in the top-left position */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-white dark:bg-[#171B24] border border-black/5 dark:border-white/10">
            <button
              type="button"
              onClick={() => setSourceTab('fotos')}
              aria-pressed={sourceTab === 'fotos'}
              className={`min-h-[40px] px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                sourceTab === 'fotos'
                  ? 'bg-[#0381FE] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#11141A] dark:hover:text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              Fotos
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceTab('dispositivo');
                fileInputRef.current?.click();
              }}
              aria-pressed={sourceTab === 'dispositivo'}
              className={`min-h-[40px] px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                sourceTab === 'dispositivo'
                  ? 'bg-[#0381FE] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#11141A] dark:hover:text-white'
              }`}
            >
              <Upload className="w-4 h-4" />
              {isReadingFile ? 'Cargando…' : 'Galería local'}
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Seleccionar foto desde tu Samsung"
          />
        </div>

        {/* Category filter tabs */}
        <div
          role="tablist"
          aria-label="Filtrar fotos por categoría"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
        >
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={activeCategory === category}
              onClick={() => setActiveCategory(category)}
              className={`min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === category
                  ? 'bg-[#11141A] text-white dark:bg-white dark:text-[#11141A]'
                  : 'bg-white dark:bg-[#171B24] text-slate-600 dark:text-slate-300 border border-black/5 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-[#202634]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Heading & concise privacy notice */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight font-display">
            Añadir fondo nuevo
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Elige una foto con un sujeto claro y buena separación del fondo para activar Escena Espacial.
          </p>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
          Procesamiento 100% local · Sin subida a la nube
        </p>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
        >
          {uploadError}
        </div>
      )}

      {/* Photo Grid + Upload Card */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Local device upload tile */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="group relative aspect-[9/16] rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#171B24] hover:border-[#0381FE] dark:hover:border-[#0381FE] flex flex-col items-center justify-center p-5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-[#0381FE]"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#0381FE]/10 text-[#0381FE] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <Upload className="w-6 h-6" />
          </div>
          <span className="text-sm font-semibold text-[#11141A] dark:text-white">
            Elegir foto propia
          </span>
          <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            JPG, PNG o WebP en tu Samsung
          </span>
        </button>

        {visiblePhotos.map((photo) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => onSelectPhoto(photo)}
            aria-label={`Elegir foto ${photo.title}`}
            className="group relative aspect-[9/16] rounded-3xl overflow-hidden bg-slate-200 dark:bg-[#1A1F2B] text-left focus-visible:outline-2 focus-visible:outline-[#0381FE] shadow-sm hover:shadow-md transition-shadow"
          >
            <img
              src={photo.src}
              alt={photo.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
            <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
              <p className="text-sm font-semibold text-white truncate">{photo.title}</p>
              <p className="mt-0.5 text-xs text-white/80 truncate">
                {photo.category} · {photo.capturedDate}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
