import { Moon, Sun, Wifi, WifiOff } from 'lucide-react';
import { LANGS, type Lang } from '../clinical/atls_offline';
import { EyeMark, Pill } from './primitives';
import { LANG_LABEL } from './strings';

export function Header({
  online,
  night,
  onToggleNight,
  live,
}: {
  online: boolean;
  night: boolean;
  onToggleNight: () => void;
  live: boolean;
}) {
  return (
    <header className="topbar">
      <div className="brand">
        <EyeMark live={live} />
        <div>
          <div className="brand-name">CHAKADOLA</div>
          <div className="brand-sub indic" lang="or">
            ଚକାଡୋଳା · Rakshak
          </div>
        </div>
      </div>
      <span className={`badge ${online ? 'online' : 'offline'}`} data-testid="net-badge" role="status">
        {online ? <Wifi size={14} strokeWidth={1.75} /> : <WifiOff size={14} strokeWidth={1.75} />}
        {online ? 'Online' : 'Offline'}
      </span>
      <Pill className="icon" aria-label={night ? 'Switch to daylight field mode' : 'Switch to night command mode'} onClick={onToggleNight}>
        {night ? <Sun size={20} strokeWidth={1.75} /> : <Moon size={20} strokeWidth={1.75} />}
      </Pill>
    </header>
  );
}

export function LangBar({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  return (
    <nav className="langbar" aria-label="Language">
      {LANGS.map((l) => (
        <Pill key={l} lang={l} className={l === lang ? 'selected' : ''} aria-pressed={l === lang} onClick={() => onLang(l)} data-testid={`lang-${l}`}>
          {LANG_LABEL[l]}
        </Pill>
      ))}
    </nav>
  );
}
