export const THEMES = [
  // ── Deportivos ─────────────────────────────────────────────────────────────
  {
    id: 'verde',
    nombre: 'Verde Cancha',
    emoji: '🌿',
    tipo: 'Deportivo',
    color: '#16a34a',
    colorFrom: '#22c55e',
  },
  {
    id: 'azul',
    nombre: 'Azul Titanio',
    emoji: '⚡',
    tipo: 'Deportivo',
    color: '#2563eb',
    colorFrom: '#60a5fa',
  },
  {
    id: 'naranja',
    nombre: 'Naranja Fuego',
    emoji: '🔥',
    tipo: 'Deportivo',
    color: '#ea580c',
    colorFrom: '#fb923c',
  },
  // ── Elegantes ──────────────────────────────────────────────────────────────
  {
    id: 'negro',
    nombre: 'Negro Élite',
    emoji: '⚫',
    tipo: 'Elegante',
    color: '#1f2937',
    colorFrom: '#4b5563',
  },
  {
    id: 'dorado',
    nombre: 'Dorado Premium',
    emoji: '✨',
    tipo: 'Elegante',
    color: '#d97706',
    colorFrom: '#fbbf24',
  },
  {
    id: 'indigo',
    nombre: 'Índigo Real',
    emoji: '💎',
    tipo: 'Elegante',
    color: '#4f46e5',
    colorFrom: '#818cf8',
  },
]

export const applyTheme = (themeId) => {
  document.documentElement.setAttribute('data-theme', themeId || 'verde')
  localStorage.setItem('tema_activo', themeId || 'verde')
}
