'use client'

import { usePathname } from 'next/navigation';
import Header from '@/components/Header';
import Login from '@/app/Login';
import Loading from '@/app/loading';
import ThemeProvider from '@/components/ThemeProvider';
import { UserContext } from '@lib/context';
import { useUserData } from '@lib/hooks';

function LegacyShell({ children }) {
  const userData = useUserData();

  return (
    <ThemeProvider>
      <UserContext.Provider value={userData}>
        {userData.loading ? <Loading /> : userData.username ? (
          <>
            <Header />
            {children}
          </>
        ) : (
          <Login />
        )}
      </UserContext.Provider>
    </ThemeProvider>
  );
}

export default function AppShell({ children }) {
  const pathname = usePathname();
  return pathname === '/' ? children : <LegacyShell>{children}</LegacyShell>;
}

