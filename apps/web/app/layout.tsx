import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import './globals.css';
import './design-system.css';
import type { Metadata } from 'next';
export const metadata:Metadata={title:'BERTH · Inference operations',description:'Evidence-backed inference demand and capacity operations for OpenMinion workloads.',icons:{icon:'/icon.svg',shortcut:'/icon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}><body>{children}</body></html>}
