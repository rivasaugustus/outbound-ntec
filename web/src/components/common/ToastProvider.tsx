'use client';

import { Toaster } from 'react-hot-toast';

export const ToastProvider = () => (
  <Toaster
    position="bottom-center"
    toastOptions={{
      className: '!bg-raised !text-heading !rounded-card !text-[13.5px] !shadow-pop',
    }}
  />
);
