'use client';

import React, { useEffect, useState } from 'react';
import { getStoredToken, getStoredUser } from '@/lib/api';
import { AuthScreen } from '@/components/AuthScreen';
import { OrdersView } from '@/components/OrdersView';

export default function OrdersPage() {
  const [authed, setAuthed] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setAuthed(Boolean(getStoredToken() && getStoredUser()));
    setChecked(true);
  }, []);

  if (!checked) return null;
  if (!authed) return <AuthScreen onAuthenticated={() => setAuthed(true)} />;
  return <OrdersView />;
}
