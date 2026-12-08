import type { ActiveWallpapersState, PhotoItem } from './wallpaperStore';

export const SAMPLE_PHOTOS: PhotoItem[] = [
  {
    id: 'photo-portrait-terrace',
    title: 'Mirador costero',
    subtitle: 'Sujeto en primer plano · Bokeh marino',
    category: 'Retratos',
    src: '/src/assets/images/portrait_terrace_1796678179431.jpg',
    capturedDate: '4 nov 2026',
  },
  {
    id: 'photo-golden-puppy',
    title: 'Cachorro en el banco',
    subtitle: 'Mascota enfocada · Parque otoñal',
    category: 'Mascotas',
    src: '/src/assets/images/golden_puppy_1796678181691.jpg',
    capturedDate: '2 nov 2026',
  },
  {
    id: 'photo-seoul-tower',
    title: 'Torre al anochecer',
    subtitle: 'Arquitectura vertical · Crepúsculo',
    category: 'Arquitectura',
    src: '/src/assets/images/seoul_tower_dusk_1796678196375.jpg',
    capturedDate: '29 oct 2026',
  },
  {
    id: 'photo-alpine-peak',
    title: 'Cumbre alpina',
    subtitle: 'Relieve rocoso · Niebla y amanecer',
    category: 'Paisajes',
    src: '/src/assets/images/alpine_peak_1796678181845.jpg',
    capturedDate: '21 oct 2026',
  },
  {
    id: 'photo-cat-window',
    title: 'Gato en la ventana',
    subtitle: 'Retrato de mascota · Tejados al fondo',
    category: 'Mascotas',
    src: '/src/assets/images/cat_window_1796678182908.jpg',
    capturedDate: '17 oct 2026',
  },
];

export const INITIAL_WALLPAPERS_STATE: ActiveWallpapersState = {
  lockScreenId: 'wp-initial-alpine',
  homeScreenId: 'wp-initial-tower',
  coverScreenId: 'wp-initial-puppy',
  savedWallpapers: [
    {
      id: 'wp-initial-alpine',
      photoId: 'photo-alpine-peak',
      title: 'Cumbre alpina',
      src: '/src/assets/images/alpine_peak_1796678181845.jpg',
      spatial: {
        enabled: true,
        intensity: 78,
        clockBehindSubject: true,
        clockStyle: 'bold',
      },
      separationScore: 89,
      appliedAt: '5 nov 2026',
      targets: ['lock'],
    },
    {
      id: 'wp-initial-tower',
      photoId: 'photo-seoul-tower',
      title: 'Torre al anochecer',
      src: '/src/assets/images/seoul_tower_dusk_1796678196375.jpg',
      spatial: {
        enabled: true,
        intensity: 74,
        clockBehindSubject: true,
        clockStyle: 'editorial',
      },
      separationScore: 92,
      appliedAt: '5 nov 2026',
      targets: ['home'],
    },
    {
      id: 'wp-initial-puppy',
      photoId: 'photo-golden-puppy',
      title: 'Cachorro en el banco',
      src: '/src/assets/images/golden_puppy_1796678181691.jpg',
      spatial: {
        enabled: true,
        intensity: 72,
        clockBehindSubject: true,
        clockStyle: 'minimal',
      },
      separationScore: 87,
      appliedAt: '3 nov 2026',
      targets: ['cover'],
    },
  ],
};
