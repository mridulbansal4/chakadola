import { Moon, Sun, Wifi, WifiOff } from 'lucide-react';
import { LANGS, type Lang } from '../clinical/atls_offline';
import { Badge, Button, EyeMark, WordmarkMark } from './primitives';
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
        <EyeMark size={38} live={live} />
        <div className="brand-copy">
          <h1 className="brand-name" aria-label="CHAKADOLA">
            <WordmarkMark height={15} />
          </h1>
          <div className="brand-sub">
            <span className="indic" lang="or">
              ଚକାଡୋଳା
            </span>
            <span className="brand-tag">Rakshak field</span>
          </div>
        </div>
      </div>
      <Badge
        variant={online ? 'online' : 'offline'}
        testId="net-badge"
        role="status"
        icon={
          online ? (
            <Wifi size={14} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <WifiOff size={14} strokeWidth={1.75} aria-hidden="true" />
          )
        }
      >
        {online ? 'Online' : 'Offline'}
      </Badge>
      <Button
        variant="secondary"
        size="icon"
        aria-pressed={night}
        aria-label={night ? 'Exit night command mode' : 'Switch to night command mode'}
        onClick={onToggleNight}
        data-testid="theme-toggle"
      >
        {night ? <Sun size={19} strokeWidth={1.75} aria-hidden="true" /> : <Moon size={19} strokeWidth={1.75} aria-hidden="true" />}
      </Button>
    </header>
  );
}

export function LangBar({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  return (
    <nav className="langbar" aria-label="Language">
      {LANGS.map((l) => (
        <Button
          key={l}
          lang={l}
          variant="ghost"
          className={l === lang ? 'lang-pill selected' : 'lang-pill'}
          aria-pressed={l === lang}
          onClick={() => onLang(l)}
          data-testid={`lang-${l}`}
        >
          {LANG_LABEL[l]}
        </Button>
      ))}
    </nav>
  );
}
