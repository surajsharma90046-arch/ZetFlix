import { useState, useEffect } from 'react';
import { api } from './api';

export function sanitizeHolderHandle(raw: string): string {
  return raw.replace(/@+/g, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
}

export function formatSingleAtHandle(raw: string): string {
  const clean = sanitizeHolderHandle(raw);
  return clean ? `@${clean}` : '@';
}

export function slugifyHandleFromName(name: string): string {
  const cleanWords = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (cleanWords.length === 0) return '';
  return cleanWords.join('_').replace(/_+/g, '_').slice(0, 32);
}

export function generateLocalHolderSuggestions(name: string): string[] {
  const cleanWords = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const primary = cleanWords[0] || 'creator';
  const surname = cleanWords.length > 1 ? cleanWords[cleanWords.length - 1] : '';

  const candidates: string[] = [
    surname ? `${primary}_${surname}` : `${primary}_official`,
    `${primary}123`,
    `${primary}_24`,
    `${primary}_222`,
    surname ? `${primary}_${surname}_123` : `${primary}_888`,
    `${primary}_studio`,
    `${primary}_pro`,
  ];

  return Array.from(new Set(candidates.map((c) => sanitizeHolderHandle(c)).filter(Boolean))).slice(0, 5);
}

export const MAX_BIO_WORDS = 5000;

export function countBioWords(text: string): number {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

interface UseProfileNameValidationOptions {
  forNewAccount?: boolean;
}

export function useProfileNameValidation(
  initialName: string,
  currentUserId?: string,
  options: UseProfileNameValidationOptions = {}
) {
  const { forNewAccount = false } = options;
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [checkingName, setCheckingName] = useState(false);
  const [verifiedUniqueName, setVerifiedUniqueName] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>(() =>
    generateLocalHolderSuggestions(initialName)
  );

  useEffect(() => {
    setName(initialName);
    setNameError(null);
    setVerifiedUniqueName(null);
  }, [initialName, currentUserId]);

  useEffect(() => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(forNewAccount ? null : 'Channel Name cannot be empty.');
      setVerifiedUniqueName(null);
      setCheckingName(false);
      return;
    }

    if (trimmed.length < 2) {
      setNameError(forNewAccount ? null : 'Channel Name must be at least 2 characters.');
      setVerifiedUniqueName(null);
      setCheckingName(false);
      return;
    }

    // Exact identity check (even a case or space change must be verified on server)
    if (!forNewAccount && trimmed === initialName.trim()) {
      setNameError(null);
      setVerifiedUniqueName(null);
      setCheckingName(false);
      return;
    }

    let cancelled = false;
    setCheckingName(true);
    setVerifiedUniqueName(null);
    const timer = setTimeout(async () => {
      try {
        const res = await api.checkNameUniqueness(trimmed, forNewAccount);
        if (cancelled) return;
        if (!res.available) {
          setNameError(
            res.error ||
              'This channel name is already taken. Change at least one letter, case, or spacing to make it unique.'
          );
          setVerifiedUniqueName(null);
        } else {
          setNameError(null);
          setVerifiedUniqueName(trimmed);
        }
      } catch {
        if (cancelled) return;
        setNameError(null);
        setVerifiedUniqueName(trimmed);
      } finally {
        if (!cancelled) setCheckingName(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, initialName, currentUserId, forNewAccount]);

  useEffect(() => {
    const trimmed = name.trim();
    if (trimmed.length >= 2) {
      setSuggestions(generateLocalHolderSuggestions(trimmed));
      api
        .getHolderSuggestions(trimmed)
        .then((res) => {
          if (res.suggestions && res.suggestions.length > 0) {
            setSuggestions(
              res.suggestions.map((s) => sanitizeHolderHandle(s)).filter(Boolean)
            );
          }
        })
        .catch(() => {});
    } else if (forNewAccount) {
      setSuggestions([]);
    }
  }, [name, forNewAccount]);

  const trimmed = name.trim();
  const isUniqueNameEntered =
    Boolean(trimmed) &&
    trimmed.length >= 2 &&
    !checkingName &&
    !nameError &&
    verifiedUniqueName === trimmed;

  return {
    name,
    setName,
    nameError,
    checkingName,
    isUniqueNameEntered,
    suggestions,
  };
}
