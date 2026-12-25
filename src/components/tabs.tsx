"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUnread } from "@/lib/data";
import { GoalsIcon, PartnerIcon, TodayIcon } from "./icons";

const TABS = [["/today", "Today", TodayIcon], ["/goals", "Goals", GoalsIcon], ["/partner", "Partner", PartnerIcon]] as const;
export function Tabs() {
  const path = usePathname();
  const unread = useUnread();
  return (
    <nav className="tabs" aria-label="Main">
      {TABS.map(([href, name, Icon]) => (
        <Link key={href} href={href} aria-current={path === href || (href === "/goals" && path.startsWith("/goals/")) ? "page" : undefined}><Icon />{name}
          {href === "/partner" && unread > 0 && path !== "/partner" && <span className="dot"><span className="sr-only">New messages: </span>{unread > 9 ? "9+" : unread}</span>}
        </Link>
      ))}
    </nav>
  );
}
