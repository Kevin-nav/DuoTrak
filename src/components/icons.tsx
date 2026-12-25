import type { ReactNode } from "react";
import type { Picture as PictureName } from "../../packages/domain/src/plan";

const Line = ({ children, width = 2 }: { children: ReactNode; width?: number }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const PICTURES: Record<PictureName, [string, ReactNode]> = {
  read: ["#FBE3A6", <path key="p" d="M12 6.5C9.500 4.700 6 4.500 3 5v13c3-.5 6.500-.3 9 1.500 2.500-1.800 6-2 9-1.500V5c-3-.5-6.500-.3-9 1.500zM12 6.500v13" />],
  move: ["#C6E6DA", <g key="p"><circle cx="14" cy="4.2" r="1.8" /><path d="M6.500 10.500l4-2.500 3.500 1.500 1.500 3 3.500 1M12.500 9.500l-2 5 3.500 2.500.5 4.500M10 15.500L7.500 19H4" /></g>],
  study: ["#D5DDFA", <path key="p" d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500" />],
  save: ["#FAD0BC", <g key="p"><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></g>],
  sleep: ["#D9D3EC", <path key="p" d="M19.500 14.500A8.300 8.300 0 0 1 9.500 4.500a8.300 8.300 0 1 0 10 10z" />],
  pray: ["#F6E0C2", <path key="p" d="M12 3c2 2.300 3 3.700 3 5.200a3 3 0 0 1-6 0C9 6.700 10 5.300 12 3zM8 13.500h8V21H8z" />],
  mine: ["#F6E0C2", <path key="p" d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z" />],
};
export const Picture = ({ name }: { name: PictureName }) => <span className="picture" style={{ background: PICTURES[name][0] }}><Line>{PICTURES[name][1]}</Line></span>;
export const Check = () => <Line width={4}><path d="M5 12.500l4.500 4.500L19 7.500" stroke="#fff" /></Line>;
export const Chevron = () => <svg viewBox="0 0 10 18" fill="none" stroke="#8A7A69" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1.500 2L8 9l-6.500 7" /></svg>;
export const TodayIcon = () => <Line width={2.3}><circle cx="12" cy="12" r="9" /><path d="M8 12.300l2.800 2.800L16 9.700" /></Line>;
export const GoalsIcon = () => <Line width={2.3}><path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01" /></Line>;
export const PartnerIcon = () => <Line width={2.3}><circle cx="8.5" cy="9" r="3.5" /><circle cx="16.5" cy="10" r="2.8" /><path d="M2.500 19c.5-3.500 3-5 6-5s5.500 1.500 6 5M17 15.200c2.500 0 4 1.300 4.500 3.800" /></Line>;
export const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width="21" aria-hidden="true"><path fill="#4285F4" d="M22.600 12.300c0-.8-.1-1.500-.2-2.300H12v4.300h6a5.100 5.100 0 0 1-2.200 3.300v2.800h3.600c2-1.900 3.200-4.700 3.200-8.100z" /><path fill="#34A853" d="M12 23c3 0 5.500-1 7.300-2.700l-3.600-2.800c-1 .7-2.200 1.100-3.700 1.100-2.900 0-5.300-1.900-6.200-4.500H2.200v2.800A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.800 14.100a6.600 6.600 0 0 1 0-4.200V7.100H2.200a11 11 0 0 0 0 9.800z" /><path fill="#EA4335" d="M12 5.400c1.600 0 3.100.6 4.200 1.600l3.200-3.100A11 11 0 0 0 2.200 7.100l3.600 2.800C6.700 7.300 9.100 5.400 12 5.400z" /></svg>
);
