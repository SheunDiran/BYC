import React, { createContext, useCallback, useContext, useState } from 'react';

interface WaitlistContextValue {
  isOpen: boolean;
  source: string;
  openWaitlistModal: (source?: string) => void;
  closeWaitlistModal: () => void;
}

const WaitlistContext = createContext<WaitlistContextValue>({
  isOpen: false,
  source: 'landing_waitlist',
  openWaitlistModal: () => {},
  closeWaitlistModal: () => {},
});

export const WaitlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [source, setSource] = useState('landing_waitlist');

  const openWaitlistModal = useCallback((nextSource = 'landing_waitlist') => {
    setSource(nextSource);
    setIsOpen(true);
  }, []);

  const closeWaitlistModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <WaitlistContext.Provider
      value={{ isOpen, source, openWaitlistModal, closeWaitlistModal }}
    >
      {children}
    </WaitlistContext.Provider>
  );
};

export function useWaitlistModal(): WaitlistContextValue {
  return useContext(WaitlistContext);
}
