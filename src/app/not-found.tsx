import Link from "next/link";
import { Pair } from "@/components/art";

export default function NotFound() {
  return <main className="screen"><div className="my-auto stack text-center"><div className="mx-auto w-full max-w-xs"><Pair mood="waiting" /></div><h1>There&apos;s nothing here</h1><p>The page may have moved.</p></div><Link href="/today" className="btn btn-main">Go to Today</Link></main>;
}
