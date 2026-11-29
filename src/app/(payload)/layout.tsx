import '@payloadcms/next/css';
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts';
import { headers } from 'next/headers';
import React from 'react';

import { portalFonts } from '@/config/fonts';
import { protectServerAction } from '@/modules/security/server-action';
import config from '@payload-config';

import { importMap } from './admin/importMap.js';

import type { ServerFunctionClient } from 'payload';
import './custom.scss';

type Args = {
  children: React.ReactNode;
};

const serverFunction: ServerFunctionClient = async function (args) {
  'use server';
  return protectServerAction(new Headers(await headers()), () =>
    handleServerFunctions({
      ...args,
      config,
      importMap,
    }),
  );
};

const Layout = ({ children }: Args) => (
  <RootLayout
    config={config}
    htmlProps={{ className: portalFonts }}
    importMap={importMap}
    serverFunction={serverFunction}
  >
    {children}
  </RootLayout>
);

export default Layout;
