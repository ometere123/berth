import './globals.css';
import type { Metadata } from 'next';
export const metadata:Metadata={title:'BERTH · Inference operations',description:'Evidence-backed inference demand and capacity operations for OpenMinion workloads.',icons:{icon:'/icon.svg',shortcut:'/icon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
