import { Clock, Search, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_RECENT_SEARCHES = 6;

function readStoredSearches(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === 'string' && item.trim() !== '')
      : [];
  } catch {
    return [];
  }
}

function writeStoredSearches(storageKey, items) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export default function RecentSearchInput({
  id,
  value,
  onChange,
  debouncedValue,
  placeholder = 'Search...',
  storageKey = 'auspify_recent_searches_transactions',
  className = '',
}) {
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() =>
    readStoredSearches(storageKey)
  );

  // Sync when storageKey changes (e.g., per user/page)
  useEffect(() => {
    setRecentSearches(readStoredSearches(storageKey));
  }, [storageKey]);

  const saveSearchQuery = useCallback(
    (query) => {
      const trimmed = typeof query === 'string' ? query.trim() : '';
      if (trimmed.length < 2) return;

      setRecentSearches((prev) => {
        const filtered = prev.filter(
          (item) => item.toLowerCase() !== trimmed.toLowerCase()
        );
        const next = [trimmed, ...filtered].slice(0, MAX_RECENT_SEARCHES);
        writeStoredSearches(storageKey, next);
        return next;
      });
    },
    [storageKey]
  );

  // Automatically save debounced search queries once the user stops typing
  useEffect(() => {
    if (debouncedValue && debouncedValue.trim().length >= 2) {
      saveSearchQuery(debouncedValue);
    }
  }, [debouncedValue, saveSearchQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function handleSelect(query) {
    onChange(query);
    saveSearchQuery(query);
    setIsOpen(false);
  }

  function handleRemoveItem(e, queryToRemove) {
    e.stopPropagation();
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== queryToRemove);
      writeStoredSearches(storageKey, next);
      return next;
    });
  }

  function handleClearAll(e) {
    e.stopPropagation();
    setRecentSearches([]);
    writeStoredSearches(storageKey, []);
    setIsOpen(false);
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'Enter' && value.trim().length >= 2) {
      saveSearchQuery(value);
      setIsOpen(false);
    }
  }

  const normalizedValue = value.trim().toLowerCase();
  const visibleItems = normalizedValue
    ? recentSearches.filter((item) =>
        item.toLowerCase().includes(normalizedValue)
      )
    : recentSearches;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        id={id}
        type="text"
        value={value}
        onFocus={() => setIsOpen(true)}
        onClick={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
        }}
        placeholder={placeholder}
        autoComplete="off"
        aria-expanded={isOpen && visibleItems.length > 0}
        aria-haspopup="listbox"
        className="w-full pl-9 pr-8 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
      />

      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search text"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}

      {isOpen && visibleItems.length > 0 && (
        <div
          role="listbox"
          aria-label="Recent searches"
          className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-md overflow-hidden"
        >
          <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Recent Searches
            </span>
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Clear all
            </button>
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
            {visibleItems.map((item) => (
              <li key={item}>
                <div
                  role="option"
                  aria-selected={item === value}
                  onClick={() => handleSelect(item)}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    <span className="truncate">{item}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleRemoveItem(e, item)}
                    aria-label={`Remove "${item}" from recent searches`}
                    className="p-1 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
