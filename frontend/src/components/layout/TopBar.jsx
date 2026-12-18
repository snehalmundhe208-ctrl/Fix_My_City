import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { Volume2, VolumeX } from 'lucide-react';

export const TopBar = () => {
  const { lang, setLang } = useLanguage();
  const { fontSize, setFontSize, screenReaderActive, toggleScreenReader } = useAccessibility();

  return (
    <div className="w-full select-none">
      {/* Thin civic strip */}
      <div className="gov-tricolor-strip" aria-hidden="true" />

      {/* Slim Dark Navy Utility Bar */}
      <div className="bg-navy-900 text-gray-100 text-xs border-b border-navy-700">
        <div className="portal-container flex flex-wrap items-center justify-between gap-2 py-1">
          {/* Left: Skip to main content + 3 compact utility links */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
            <a
              href="#main-content"
              className="inline-flex items-center min-h-[36px] px-1.5 text-xs font-semibold text-amber-300 hover:text-white underline underline-offset-2 rounded-[2px] focus-visible:ring-2 focus-visible:ring-white"
            >
              Skip to main content
            </a>
            <span className="text-navy-200/40 hidden sm:inline" aria-hidden="true">|</span>
            <Link
              to="/track"
              className="hidden sm:inline-flex items-center min-h-[36px] px-1.5 text-xs text-gray-200 hover:text-white hover:underline"
            >
              Track Grievance
            </Link>
            <span className="text-navy-200/40 hidden md:inline" aria-hidden="true">|</span>
            <Link
              to="/about"
              className="hidden md:inline-flex items-center min-h-[36px] px-1.5 text-xs text-gray-200 hover:text-white hover:underline"
            >
              Citizen Charter
            </Link>
            <span className="text-navy-200/40 hidden md:inline" aria-hidden="true">|</span>
            <Link
              to="/contact"
              className="hidden md:inline-flex items-center min-h-[36px] px-1.5 text-xs text-gray-200 hover:text-white hover:underline"
            >
              Helpline: 1800-120-2255
            </Link>
          </div>

          {/* Right: Text Size (A- A A+), Language selector, Screen Reader */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div
              className="flex items-center border border-navy-700 bg-navy-950 rounded-[2px]"
              role="group"
              aria-label="Text size controls"
            >
              <button
                type="button"
                onClick={() => setFontSize('sm')}
                className={`min-w-[36px] min-h-[36px] px-2 text-xs font-bold transition-colors ${
                  fontSize === 'sm' ? 'bg-white text-navy-900' : 'text-gray-200 hover:text-white hover:bg-navy-800'
                }`}
                title="Decrease Font Size"
                aria-pressed={fontSize === 'sm'}
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontSize('base')}
                className={`min-w-[36px] min-h-[36px] px-2 text-xs font-bold border-x border-navy-700 transition-colors ${
                  fontSize === 'base' ? 'bg-white text-navy-900' : 'text-gray-200 hover:text-white hover:bg-navy-800'
                }`}
                title="Default Font Size"
                aria-pressed={fontSize === 'base'}
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontSize('lg')}
                className={`min-w-[36px] min-h-[36px] px-2 text-xs font-bold transition-colors ${
                  fontSize === 'lg' ? 'bg-white text-navy-900' : 'text-gray-200 hover:text-white hover:bg-navy-800'
                }`}
                title="Increase Font Size"
                aria-pressed={fontSize === 'lg'}
              >
                A+
              </button>
            </div>

            <div
              className="flex items-center border border-navy-700 bg-navy-950 rounded-[2px]"
              role="group"
              aria-label="Language selection"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[36px] px-2 text-xs transition-colors ${
                  lang === 'en' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white hover:bg-navy-800'
                }`}
                aria-pressed={lang === 'en'}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`min-h-[36px] px-2 text-xs border-x border-navy-700 transition-colors ${
                  lang === 'hi' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white hover:bg-navy-800'
                }`}
                aria-pressed={lang === 'hi'}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang('mr')}
                className={`min-h-[36px] px-2 text-xs transition-colors ${
                  lang === 'mr' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white hover:bg-navy-800'
                }`}
                aria-pressed={lang === 'mr'}
              >
                मराठी
              </button>
            </div>

            <button
              type="button"
              onClick={toggleScreenReader}
              className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-[2px] text-xs font-semibold border transition-colors ${
                screenReaderActive
                  ? 'bg-status-resolvedBg text-status-resolvedText border-status-resolvedBorder'
                  : 'bg-navy-950 text-gray-100 border-navy-700 hover:bg-navy-800'
              }`}
              title="Toggle Screen Reader Simulation"
              aria-pressed={screenReaderActive}
            >
              {screenReaderActive ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0 text-gray-300" aria-hidden="true" />
              )}
              <span className="hidden md:inline">Screen Reader</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
