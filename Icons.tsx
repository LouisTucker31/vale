const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const MenuIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" {...P}><path d="M4 7h16M4 12h16M4 17h16" /></svg>
);
export const PinIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg>
);
export const HeartIcon = ({ filled }: { filled?: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" {...P} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" />
  </svg>
);
export const SearchIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...P}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
);
export const LocateIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M21 3 3 10.5l7.5 2.9L13.4 21z" /></svg>
);
export const ShareIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...P}><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
);
export const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" {...P}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const RefreshIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...P}><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></svg>
);
export const OfflineCloud = () => (
  <svg width="96" height="96" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 46h26a9 9 0 0 0 1.2-17.9A13 13 0 0 0 23 25a10.5 10.5 0 0 0-3 21z" opacity=".9" />
    <path d="M10 10l44 44" />
  </svg>
);
export const ChevronLeft = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" {...P} strokeWidth={2.2}><path d="M15 5l-7 7 7 7" /></svg>
);
