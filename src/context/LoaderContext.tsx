'use client';

import { createContext, useContext, useState, useCallback, ReactNode, useRef } from 'react';
import { BrandLoader } from '@/components/BrandLoader';

interface LoaderContextType {
  showLoader: (message?: string) => void;
  hideLoader: () => void;
  isLoading: boolean;
}

const LoaderContext = createContext<LoaderContextType | undefined>(undefined);

/** Keeps the loader up long enough to read, without slowing fast actions down. */
const MIN_LOADING_DURATION = 500;

export function LoaderProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string>('Loading...');
  const loadingStartTime = useRef<number | null>(null);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showLoader = useCallback((msg: string = 'Loading...') => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }

    setMessage(msg);
    setIsLoading(true);
    loadingStartTime.current = Date.now();
  }, []);

  const hideLoader = useCallback(() => {
    if (!loadingStartTime.current) {
      setIsLoading(false);
      return;
    }

    const elapsedTime = Date.now() - loadingStartTime.current;
    const remainingTime = Math.max(0, MIN_LOADING_DURATION - elapsedTime);

    if (remainingTime === 0) {
      setIsLoading(false);
      loadingStartTime.current = null;
      return;
    }

    hideTimeoutRef.current = setTimeout(() => {
      setIsLoading(false);
      loadingStartTime.current = null;
      hideTimeoutRef.current = null;
    }, remainingTime);
  }, []);

  return (
    <LoaderContext.Provider value={{ showLoader, hideLoader, isLoading }}>
      {children}
      {isLoading && <BrandLoader message={message} />}
    </LoaderContext.Provider>
  );
}

export function useGlobalLoader() {
  const context = useContext(LoaderContext);
  if (context === undefined) {
    throw new Error('useGlobalLoader must be used within a LoaderProvider');
  }
  return context;
}
